import type { Clock } from '@hakorem/kernel';
import { createUuidV7Generator } from '@hakorem/kernel';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { Actor } from '../../../platform/context/request-context';
import type { Transaction, UnitOfWork } from '../../../platform/database/unit-of-work';
import { InvalidStateTransitionError, NotFoundError, VersionConflictError } from '../../../platform/errors/api-error';
import type { Cursors } from '../../../platform/http/cursor';
import type { Idempotency, StoredResponse } from '../../../platform/idempotency/idempotency';
import type { ApiCredentialRecord, ApiCredentials, Authoriser, IntegrationScope } from '../../iam';
import { integrationFields, nextStatus, type IntegrationStatus } from '../domain/integration';
import { ApiKeyShownOnceError, IntegrationNameTakenError } from './errors';
import type { IntegrationRecord, IntegrationStore } from './integration-store';

export const INTEGRATION_READ = 'api.integration.read';
export const INTEGRATION_MANAGE = 'api.integration.manage';
export const CREDENTIAL_READ = 'iam.api_credential.read';
export const CREDENTIAL_MANAGE = 'iam.api_credential.manage';

/** The contract's `Integration`, with the whole branches its scope reaches (A-432). */
export interface IntegrationView {
  readonly id: string;
  readonly name: string;
  readonly principalId: string;
  readonly ownerContact: string;
  readonly purpose: string;
  readonly status: IntegrationStatus;
  readonly roles: readonly string[];
  readonly branchIds: readonly string[];
  readonly credentialCount: number;
  readonly webhookEndpointCount: number;
  readonly version: number;
}

/** The contract's `ApiCredential`: never the secret or its hash. */
export interface ApiCredentialView {
  readonly id: string;
  readonly integrationId: string;
  readonly integrationName: string;
  readonly keyPrefix: string;
  readonly expiresAt: string | null;
  readonly lastUsedAt: string | null;
  readonly rateLimitPerMinute: number;
  readonly revokedAt: string | null;
  readonly createdAt: string;
}

export interface ApiCredentialSecretView {
  readonly credential: ApiCredentialView;
  readonly secret: string;
}

export interface Page<T> {
  readonly data: readonly T[];
  readonly page: { readonly nextCursor: string | null; readonly limit: number; readonly hasMore: boolean };
}

export interface IntegrationCreate {
  readonly name: string;
  readonly ownerContact: string;
  readonly purpose: string;
  readonly roleIds: readonly string[];
  readonly branchIds?: readonly string[] | undefined;
}

export interface IntegrationUpdate {
  readonly version: number;
  readonly ownerContact?: string | undefined;
  readonly purpose?: string | undefined;
  readonly roleIds?: readonly string[] | undefined;
  readonly branchIds?: readonly string[] | undefined;
}

/** The most integrations a farm keeps: every list reads them all and filters by what the reader may see. */
const MAX_INTEGRATIONS = 500;

/**
 * Integrations and their keys (FR-API-007, ADR-0112). An integration is a named third party with its own API_KEY
 * principal in IAM; its scope is that principal's role grants at whole branches, never wider than its maker holds and
 * never administration, investor, counter or second-factor permissions (IAM's `scopeProblems`). Both manage permissions
 * need a fresh step-up for every use (A-433), the policy engine asking for it. A reader sees, and a manager changes, only an integration whose every branch they hold the
 * permission at; any other is 404 alike with one that does not exist. Every handler authorises first (ADR-0035); every
 * write is keyed and audited; a key's secret is answered once and kept nowhere, not even in the stored answer a replay
 * reads.
 */
export class Integrations {
  private readonly nextId: () => string;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly store: IntegrationStore,
    private readonly credentials: ApiCredentials,
    private readonly authoriser: Authoriser,
    private readonly idempotency: Idempotency,
    private readonly audit: AuditTrail,
    private readonly cursors: Cursors,
    private readonly clock: Clock,
  ) {
    this.nextId = createUuidV7Generator(clock);
  }

  list(actor: Actor | undefined, q: { readonly cursor?: string | undefined; readonly limit: number }): Promise<Page<IntegrationView>> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, INTEGRATION_READ);
      const visible = await this.visibleIn(tx, actor!, INTEGRATION_READ);
      const binding = { operationId: 'listIntegrations', principalId: actor!.principalId, filters: {} };
      const after = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['id']!;
      const rest = visible.filter((v) => after === null || v.record.id > after);
      const rows = rest.slice(0, q.limit);
      const hasMore = rest.length > q.limit;
      return { data: await this.views(tx, rows.map((r) => r.record)), page: { nextCursor: hasMore ? this.cursors.encode(binding, { id: rows.at(-1)!.record.id }) : null, limit: q.limit, hasMore } };
    });
  }

  get(actor: Actor | undefined, id: string): Promise<IntegrationView> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, INTEGRATION_READ);
      return (await this.views(tx, [await this.reachable(tx, actor!, INTEGRATION_READ, id, false)]))[0]!;
    });
  }

  /** createIntegration: 201. Its scope defaults to the whole branches where the maker manages integrations (A-432). */
  create(actor: Actor | undefined, body: IntegrationCreate, key: string): Promise<StoredResponse<IntegrationView>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      const branchIds = await this.branchesFor(tx, actor, body.branchIds);
      const claim = await this.idempotency.claim(tx, { operationId: 'createIntegration', principalId: actor!.principalId, key, request: body });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<IntegrationView>;
      const fields = integrationFields(body);
      if (await this.store.nameTaken(tx, fields.name, null)) throw new IntegrationNameTakenError(fields.name);
      const id = this.nextId();
      const principalId = await this.credentials.createPrincipalIn(tx, actor!, fields.name);
      const now = this.clock.now();
      await this.store.insert(tx, { id, principalId, ...fields, status: 'ACTIVE', version: 1 }, actor!.principalId, now);
      const scope = await this.credentials.setScopeIn(tx, actor!, principalId, body.roleIds.map((r) => r.toLowerCase()), branchIds, id);
      await this.audit.record(tx, { module: 'api', action: 'CREATE', entityType: 'Integration', entityId: id, before: null, after: { name: fields.name, purpose: fields.purpose, status: 'ACTIVE', roles: [...scope.roleCodes], branchIds: [...scope.branchIds] } });
      const response = { status: 201, body: (await this.views(tx, [(await this.store.find(tx, id, false))!]))[0]! };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  update(actor: Actor | undefined, id: string, change: IntegrationUpdate, key: string): Promise<StoredResponse<IntegrationView>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, INTEGRATION_MANAGE, { stepUp: true });
      const claim = await this.idempotency.claim(tx, { operationId: 'updateIntegration', principalId: actor!.principalId, key, request: { id, ...change } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<IntegrationView>;
      const before = await this.reachable(tx, actor!, INTEGRATION_MANAGE, id, true);
      if (before.version !== change.version) throw new VersionConflictError(`integration ${id} is at version ${String(before.version)}, not ${String(change.version)}`);
      const fields = integrationFields({ name: before.name, ownerContact: change.ownerContact ?? before.ownerContact, purpose: change.purpose ?? before.purpose });
      const now = this.clock.now();
      await this.store.update(tx, id, { ownerContact: fields.ownerContact, purpose: fields.purpose, status: before.status }, actor!.principalId, now);
      if (change.roleIds !== undefined || change.branchIds !== undefined) {
        const current = await this.credentials.grantedRolesIn(tx, before.principalId);
        const branchIds = change.branchIds === undefined ? current.branchIds : await this.branchesFor(tx, actor, change.branchIds);
        await this.credentials.setScopeIn(tx, actor!, before.principalId, change.roleIds?.map((r) => r.toLowerCase()) ?? current.roleIds, branchIds, id);
      }
      await this.audit.record(tx, { module: 'api', action: 'UPDATE', entityType: 'Integration', entityId: id, before: { purpose: before.purpose }, after: { purpose: fields.purpose } });
      const response = { status: 200, body: (await this.views(tx, [(await this.store.find(tx, id, false))!]))[0]! };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  /** suspendIntegration and resumeIntegration: the principal disabled or enabled with it, so its keys stop or act again. */
  setStatus(actor: Actor | undefined, id: string, to: IntegrationStatus, reason: string, key: string): Promise<StoredResponse<IntegrationView>> {
    const operationId = to === 'SUSPENDED' ? 'suspendIntegration' : 'resumeIntegration';
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, INTEGRATION_MANAGE);
      const claim = await this.idempotency.claim(tx, { operationId, principalId: actor!.principalId, key, request: { id, reason } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<IntegrationView>;
      const before = await this.reachable(tx, actor!, INTEGRATION_MANAGE, id, true);
      if (nextStatus(before.status, to) === null) throw new InvalidStateTransitionError(`integration ${id} is ${before.status}`);
      const now = this.clock.now();
      await this.store.update(tx, id, { ownerContact: before.ownerContact, purpose: before.purpose, status: to }, actor!.principalId, now);
      await this.credentials.setActiveIn(tx, actor!, before.principalId, to === 'ACTIVE');
      await this.audit.record(tx, { module: 'api', action: to === 'SUSPENDED' ? 'SUSPEND' : 'RESUME', entityType: 'Integration', entityId: id, before: { status: before.status }, after: { status: to }, metadata: { reason } });
      const response = { status: 200, body: (await this.views(tx, [(await this.store.find(tx, id, false))!]))[0]! };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  listCredentials(actor: Actor | undefined, q: { readonly integrationId?: string | undefined; readonly cursor?: string | undefined; readonly limit: number }): Promise<Page<ApiCredentialView>> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, CREDENTIAL_READ);
      let visible = (await this.visibleIn(tx, actor!, CREDENTIAL_READ)).map((v) => v.record);
      if (q.integrationId !== undefined) visible = visible.filter((r) => r.id === q.integrationId!.toLowerCase());
      const binding = { operationId: 'listApiCredentials', principalId: actor!.principalId, filters: { integrationId: q.integrationId ?? null } };
      const after = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['id']!;
      const found = visible.length === 0 ? [] : await this.credentials.pageIn(tx, visible.map((r) => r.principalId), after, q.limit + 1);
      const rows = found.slice(0, q.limit);
      const hasMore = found.length > q.limit;
      return { data: rows.map((r) => this.credentialView(r, visible)), page: { nextCursor: hasMore ? this.cursors.encode(binding, { id: rows.at(-1)!.id }) : null, limit: q.limit, hasMore } };
    });
  }

  /** createApiCredential: 201 with the key, once. A replay of the same request answers 422 `API_KEY_SHOWN_ONCE`. */
  createCredential(actor: Actor | undefined, body: { readonly integrationId: string; readonly rateLimitPerMinute: number; readonly expiresAt?: string | undefined }, key: string): Promise<StoredResponse<ApiCredentialSecretView>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, CREDENTIAL_MANAGE, { stepUp: true });
      const claim = await this.idempotency.claim(tx, { operationId: 'createApiCredential', principalId: actor!.principalId, key, request: body });
      if (claim.kind === 'REPLAY') throw new ApiKeyShownOnceError();
      const integration = await this.reachable(tx, actor!, CREDENTIAL_MANAGE, body.integrationId.toLowerCase(), true);
      if (integration.status !== 'ACTIVE') throw new InvalidStateTransitionError(`integration ${integration.id} is suspended`);
      const issued = await this.credentials.issueIn(tx, actor!, integration.principalId, { rateLimitPerMinute: body.rateLimitPerMinute, expiresAt: body.expiresAt === undefined ? null : new Date(body.expiresAt) }, integration.id);
      const credential = this.credentialView(issued.record, [integration]);
      await this.idempotency.complete(tx, claim.id, { status: 201, body: { credential } });
      return { status: 201, body: { credential, secret: issued.secret } };
    });
  }

  /** rotateApiCredential: 200 with the new key, once; the old one ends after its grace. A replay is 422 `API_KEY_SHOWN_ONCE`. */
  rotateCredential(actor: Actor | undefined, credentialId: string, key: string): Promise<StoredResponse<ApiCredentialSecretView>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, CREDENTIAL_MANAGE, { stepUp: true });
      const claim = await this.idempotency.claim(tx, { operationId: 'rotateApiCredential', principalId: actor!.principalId, key, request: { credentialId } });
      if (claim.kind === 'REPLAY') throw new ApiKeyShownOnceError();
      const visible = (await this.visibleIn(tx, actor!, CREDENTIAL_MANAGE)).map((v) => v.record);
      const old = await this.credentials.findIn(tx, credentialId, visible.map((r) => r.principalId));
      const integration = visible.find((r) => r.principalId === old.principalId)!;
      if (integration.status !== 'ACTIVE') throw new InvalidStateTransitionError(`integration ${integration.id} is suspended`);
      const issued = await this.credentials.rotateIn(tx, actor!, credentialId, [old.principalId], integration.id);
      const credential = this.credentialView(issued.record, visible);
      await this.idempotency.complete(tx, claim.id, { status: 200, body: { credential } });
      return { status: 200, body: { credential, secret: issued.secret } };
    });
  }

  revokeCredential(actor: Actor | undefined, credentialId: string, reason: string, key: string): Promise<StoredResponse<ApiCredentialView>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, CREDENTIAL_MANAGE);
      const claim = await this.idempotency.claim(tx, { operationId: 'revokeApiCredential', principalId: actor!.principalId, key, request: { credentialId, reason } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<ApiCredentialView>;
      const visible = (await this.visibleIn(tx, actor!, CREDENTIAL_MANAGE)).map((v) => v.record);
      const old = await this.credentials.findIn(tx, credentialId, visible.map((r) => r.principalId));
      const integration = visible.find((r) => r.principalId === old.principalId)!;
      const revoked = await this.credentials.revokeIn(tx, actor!, credentialId, [old.principalId], reason, integration.id);
      const response = { status: 200, body: this.credentialView(revoked, visible) };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  /** The branches a scope names, each one where the maker manages integrations whole-branch (403 otherwise). */
  private async branchesFor(tx: Transaction, actor: Actor | undefined, asked: readonly string[] | undefined): Promise<string[]> {
    await this.authoriser.authorise(tx, actor, INTEGRATION_MANAGE, { stepUp: true });
    if (asked === undefined) {
      return [...new Set((await this.authoriser.scopes(tx, actor!, INTEGRATION_MANAGE)).filter((g) => g.locationId === null).map((g) => g.branchId))].sort();
    }
    const branchIds = [...new Set(asked.map((b) => b.toLowerCase()))].sort();
    for (const branchId of branchIds) await this.authoriser.authorise(tx, actor, INTEGRATION_MANAGE, { branchId, stepUp: true });
    return branchIds;
  }

  /** The integrations whose every branch the actor holds the permission at, whole-branch, by id. */
  private async visibleIn(tx: Transaction, actor: Actor, permission: string): Promise<{ readonly record: IntegrationRecord; readonly scope: IntegrationScope }[]> {
    const held = new Set((await this.authoriser.scopes(tx, actor, permission)).filter((g) => g.locationId === null).map((g) => g.branchId));
    const all = await this.store.all(tx, MAX_INTEGRATIONS);
    const scopes = await this.credentials.scopesOfIn(tx, all.map((r) => r.principalId));
    return all
      .map((record) => ({ record, scope: scopes.get(record.principalId) ?? { roleCodes: [], branchIds: [] } }))
      .filter((v) => v.scope.branchIds.length > 0 && v.scope.branchIds.every((b) => held.has(b)));
  }

  private async reachable(tx: Transaction, actor: Actor, permission: string, id: string, lock: boolean): Promise<IntegrationRecord> {
    const record = await this.store.find(tx, id, lock);
    if (record === null) throw new NotFoundError(`integration ${id}`);
    const scope = (await this.credentials.scopesOfIn(tx, [record.principalId])).get(record.principalId)!;
    const held = new Set((await this.authoriser.scopes(tx, actor, permission)).filter((g) => g.locationId === null).map((g) => g.branchId));
    if (scope.branchIds.length === 0 || !scope.branchIds.every((b) => held.has(b))) throw new NotFoundError(`integration ${id}`);
    return record;
  }

  private async views(tx: Transaction, records: readonly IntegrationRecord[]): Promise<IntegrationView[]> {
    const principals = records.map((r) => r.principalId);
    const scopes = await this.credentials.scopesOfIn(tx, principals);
    const counts = await this.credentials.countsIn(tx, principals);
    return records.map((r) => ({
      id: r.id,
      name: r.name,
      principalId: r.principalId,
      ownerContact: r.ownerContact,
      purpose: r.purpose,
      status: r.status,
      roles: scopes.get(r.principalId)?.roleCodes ?? [],
      branchIds: scopes.get(r.principalId)?.branchIds ?? [],
      credentialCount: counts.get(r.principalId) ?? 0,
      webhookEndpointCount: 0,
      version: r.version,
    }));
  }

  private credentialView(record: ApiCredentialRecord, integrations: readonly IntegrationRecord[]): ApiCredentialView {
    const integration = integrations.find((i) => i.principalId === record.principalId)!;
    return {
      id: record.id,
      integrationId: integration.id,
      integrationName: integration.name,
      keyPrefix: record.keyPrefix,
      expiresAt: record.expiresAt?.toISOString() ?? null,
      lastUsedAt: record.lastUsedAt?.toISOString() ?? null,
      rateLimitPerMinute: record.rateLimitPerMinute,
      revokedAt: record.revokedAt?.toISOString() ?? null,
      createdAt: record.createdAt.toISOString(),
    };
  }
}
