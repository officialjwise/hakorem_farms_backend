import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createUuidV7Generator, type Clock } from '@hakorem/kernel';
import type { Logger } from 'pino';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { Actor } from '../../../platform/context/request-context';
import type { Transaction, UnitOfWork } from '../../../platform/database/unit-of-work';
import { BusinessRuleError, NotFoundError } from '../../../platform/errors/api-error';
import { registerMessages, translate } from '../../../platform/i18n/messages';
import { KEY_MAX_LIFE_DAYS, keyPrefixOf, keyRefusal, rotationEnd, scopeProblems, type KeyRefusal, type ScopeProblem, type ScopeRole } from '../domain/integration-scope';
import type { Authoriser } from './authoriser';

registerMessages({
  'iam.integration_scope_too_wide': 'An integration cannot be given this reach.',
  'iam.integration_scope_rule': 'Choose roles without administration, investor, counter or second-factor permissions, that you hold yourself at each branch.',
  'iam.api_credential_invalid': 'This API key cannot be issued.',
  'iam.api_credential_rule': 'Give a rate limit of 1 to 600 a minute and an expiry within a year.',
  'iam.api_credential_ended': 'This API key has already ended or been replaced.',
});

const DAY_MS = 86_400_000;
/** At most one audit row per key and reason a minute, so a flood of refused calls cannot flood the trail. */
export const KEY_AUDIT_WINDOW_SECONDS = 60;
/** last_used_at moves at most once a minute, so a busy key does not write on every call. */
const LAST_USED_RESOLUTION_MS = 60_000;
const SECRET_BYTES = 32;
const PREFIX_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const PREFIX_LENGTH = 8;

/** 422 `INTEGRATION_SCOPE_TOO_WIDE`: every rule the roles or branches break, named (ADR-0112, abuse case 78). */
export class IntegrationScopeTooWideError extends BusinessRuleError {
  readonly code = 'INTEGRATION_SCOPE_TOO_WIDE';
  readonly messageKey = 'iam.integration_scope_too_wide';

  constructor(readonly problems: readonly ScopeProblem[]) {
    super(
      'the integration scope is too wide',
      problems.map((p) => ({ field: p.permission === null ? (p.reason === 'NO_BRANCH' ? '/branchIds' : '/roleIds') : `/roleIds/${p.roleCode ?? ''}/${p.permission}`, code: p.reason, message: translate('iam.integration_scope_rule') })),
    );
  }
}

/** 422 `API_CREDENTIAL_INVALID`: a rate limit outside 1 to 600 a minute, or an expiry past now plus a year or not ahead. */
export class ApiCredentialInvalidError extends BusinessRuleError {
  readonly code = 'API_CREDENTIAL_INVALID';
  readonly messageKey = 'iam.api_credential_invalid';

  constructor(field: '/rateLimitPerMinute' | '/expiresAt', rule: string) {
    super(`the key cannot be issued: ${rule}`, [{ field, code: rule, message: translate('iam.api_credential_rule') }]);
  }
}

/** 422 `API_CREDENTIAL_ENDED`: rotating a key already replaced or ended, or revoking one already ended. */
export class ApiCredentialEndedError extends BusinessRuleError {
  readonly code = 'API_CREDENTIAL_ENDED';
  readonly messageKey = 'iam.api_credential_ended';
}

/** A key as listed: never its secret or its hash. */
export interface ApiCredentialRecord {
  readonly id: string;
  readonly principalId: string;
  readonly keyPrefix: string;
  readonly expiresAt: Date | null;
  readonly lastUsedAt: Date | null;
  readonly rateLimitPerMinute: number;
  readonly revokedAt: Date | null;
  readonly replacedById: string | null;
  readonly createdAt: Date;
}

/** A key found by its prefix at authentication: what decides whether it may act. */
export interface PresentedKeyRecord extends ApiCredentialRecord {
  readonly keyHash: Buffer;
  readonly principalActive: boolean;
  readonly displayName: string;
}

export interface IntegrationGrant {
  readonly principalId: string;
  readonly roleId: string;
  readonly roleCode: string;
  readonly branchId: string;
}

export const API_CREDENTIAL_STORE = Symbol('API_CREDENTIAL_STORE');

/** IAM's own rows for integrations' principals, grants and keys, in the caller's transaction. */
export interface ApiCredentialStore {
  insertPrincipal(tx: Transaction, id: string, displayName: string, actorId: string, at: Date): Promise<void>;
  setPrincipalStatus(tx: Transaction, id: string, status: 'ACTIVE' | 'DISABLED', actorId: string, at: Date): Promise<void>;
  principalKind(tx: Transaction, id: string): Promise<string | null>;
  scopeRoles(tx: Transaction, roleIds: readonly string[]): Promise<ScopeRole[]>;
  grantsOf(tx: Transaction, principalIds: readonly string[], at: Date): Promise<IntegrationGrant[]>;
  insertGrant(tx: Transaction, grant: { readonly id: string; readonly principalId: string; readonly roleId: string; readonly branchId: string }, actorId: string, at: Date): Promise<void>;
  endGrant(tx: Transaction, principalId: string, roleId: string, branchId: string, reason: string, actorId: string, at: Date): Promise<void>;
  insertCredential(tx: Transaction, row: ApiCredentialRecord & { readonly keyHash: Buffer }, actorId: string): Promise<void>;
  credential(tx: Transaction, id: string, lock: boolean): Promise<ApiCredentialRecord | null>;
  byPrefix(tx: Transaction, prefix: string): Promise<PresentedKeyRecord | null>;
  endCredential(tx: Transaction, id: string, end: { readonly at: Date; readonly reason: string; readonly replacedById: string | null }, actorId: string, now: Date): Promise<void>;
  touch(tx: Transaction, id: string, at: Date): Promise<void>;
  page(tx: Transaction, principalIds: readonly string[], afterId: string | null, limit: number): Promise<ApiCredentialRecord[]>;
  counts(tx: Transaction, principalIds: readonly string[], at: Date): Promise<ReadonlyMap<string, number>>;
}

export interface IssuedKey {
  readonly record: ApiCredentialRecord;
  /** The whole key, `hk_live_<prefix>.<secret>`: returned to the maker once and never stored, logged or audited. */
  readonly secret: string;
}

export interface IntegrationScope {
  readonly roleCodes: readonly string[];
  readonly branchIds: readonly string[];
}

export type KeyAuthentication =
  | { readonly kind: 'ACCEPTED'; readonly actor: Actor; readonly credentialId: string; readonly rateLimitPerMinute: number }
  | { readonly kind: 'REFUSED'; readonly reason: KeyRefusal; readonly credentialId: string | null; readonly principalId: string | null; readonly keyPrefix: string | null };

function sha256(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function newPrefix(): string {
  const bytes = randomBytes(PREFIX_LENGTH);
  let out = 'hk_live_';
  for (const byte of bytes) out += PREFIX_ALPHABET[byte % PREFIX_ALPHABET.length];
  return out;
}

/**
 * Integrations' identities and keys (FR-API-007, ADR-0016, ADR-0112): IAM's side of the API module's integrations.
 * An integration is an API_KEY principal whose scope is its role grants, limited by `scopeProblems`; a key is shown
 * once and only its SHA-256 is kept; rotation ends the old key after a 24-hour grace, revocation at once; a suspended
 * integration's principal is disabled, which ends every key and grant it has. The `...In` functions run in the
 * caller's transaction and authorise nothing: the API module's handlers authorise first (ADR-0035). Every change is
 * audited without the secret; a refused scope is audited on its own connection, so it outlives the refusal.
 */
export class ApiCredentials {
  private readonly nextId: () => string;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly store: ApiCredentialStore,
    private readonly authoriser: Authoriser,
    private readonly audit: AuditTrail,
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {
    this.nextId = createUuidV7Generator(clock);
  }

  /** A new integration's principal, ACTIVE, with no grant. */
  async createPrincipalIn(tx: Transaction, actor: Actor, displayName: string): Promise<string> {
    const id = this.nextId();
    await this.store.insertPrincipal(tx, id, displayName, actor.principalId, this.clock.now());
    return id;
  }

  /** Suspends (DISABLED) or resumes (ACTIVE) an integration's principal: its keys and grants stop or act again. */
  async setActiveIn(tx: Transaction, actor: Actor, principalId: string, active: boolean): Promise<void> {
    await this.requireIntegrationPrincipal(tx, principalId);
    await this.store.setPrincipalStatus(tx, principalId, active ? 'ACTIVE' : 'DISABLED', actor.principalId, this.clock.now());
  }

  /**
   * Sets an integration's scope to exactly these roles at these whole branches: grants not wanted are ended, new ones
   * made. Refused whole, with every rule named, when `scopeProblems` finds any (422 `INTEGRATION_SCOPE_TOO_WIDE`).
   */
  async setScopeIn(tx: Transaction, actor: Actor, principalId: string, roleIds: readonly string[], branchIds: readonly string[], integrationId: string): Promise<IntegrationScope> {
    await this.requireIntegrationPrincipal(tx, principalId);
    const roles = await this.store.scopeRoles(tx, roleIds);
    const held = new Map<string, ReadonlySet<string>>();
    for (const permission of new Set(roles.flatMap((r) => r.permissions.map((p) => p.code)))) {
      held.set(permission, new Set((await this.authoriser.scopes(tx, actor, permission)).filter((g) => g.locationId === null).map((g) => g.branchId)));
    }
    const problems = scopeProblems({ roleIds, branchIds, roles, makerHolds: (permission, branchId) => held.get(permission)?.has(branchId) === true });
    if (problems.length > 0) {
      await this.audit.recordDetached({
        module: 'iam',
        action: 'API_SCOPE_REFUSED',
        entityType: 'Integration',
        entityId: integrationId,
        metadata: { integrationId, principalId, roleIds: [...roleIds], branchIds: [...branchIds], problems: problems.map((p) => ({ ...p })) },
      });
      throw new IntegrationScopeTooWideError(problems);
    }
    const now = this.clock.now();
    const current = await this.store.grantsOf(tx, [principalId], now);
    const wanted = new Set(roles.flatMap((r) => branchIds.map((b) => `${r.id}|${b}`)));
    const have = new Set(current.map((g) => `${g.roleId}|${g.branchId}`));
    for (const grant of current) {
      if (!wanted.has(`${grant.roleId}|${grant.branchId}`)) await this.store.endGrant(tx, principalId, grant.roleId, grant.branchId, 'integration scope changed', actor.principalId, now);
    }
    for (const key of wanted) {
      if (have.has(key)) continue;
      const [roleId, branchId] = key.split('|') as [string, string];
      await this.store.insertGrant(tx, { id: this.nextId(), principalId, roleId, branchId }, actor.principalId, now);
    }
    const scope = { roleCodes: roles.map((r) => r.code).sort(), branchIds: [...branchIds].sort() };
    await this.audit.record(tx, {
      module: 'iam',
      action: 'API_SCOPE_SET',
      entityType: 'Integration',
      entityId: integrationId,
      before: { roleCodes: [...new Set(current.map((g) => g.roleCode))].sort(), branchIds: [...new Set(current.map((g) => g.branchId))].sort() },
      after: { ...scope },
      metadata: { integrationId, principalId },
    });
    return scope;
  }

  /** The role codes and whole branches each integration principal holds now. */
  async scopesOfIn(tx: Transaction, principalIds: readonly string[]): Promise<ReadonlyMap<string, IntegrationScope>> {
    const grants = await this.store.grantsOf(tx, principalIds, this.clock.now());
    const out = new Map<string, IntegrationScope>();
    for (const principalId of principalIds) {
      const own = grants.filter((g) => g.principalId === principalId);
      out.set(principalId, { roleCodes: [...new Set(own.map((g) => g.roleCode))].sort(), branchIds: [...new Set(own.map((g) => g.branchId))].sort() });
    }
    return out;
  }

  /** The role ids and whole branches an integration principal holds now, to change one side of its scope. */
  async grantedRolesIn(tx: Transaction, principalId: string): Promise<{ readonly roleIds: readonly string[]; readonly branchIds: readonly string[] }> {
    const grants = await this.store.grantsOf(tx, [principalId], this.clock.now());
    return { roleIds: [...new Set(grants.map((g) => g.roleId))].sort(), branchIds: [...new Set(grants.map((g) => g.branchId))].sort() };
  }

  /** The number of keys each principal holds that are not ended now. */
  countsIn(tx: Transaction, principalIds: readonly string[]): Promise<ReadonlyMap<string, number>> {
    return this.store.counts(tx, principalIds, this.clock.now());
  }

  /** Issues a key: 1 to 600 calls a minute, ending at most a year ahead (a year when not asked, A-433). */
  async issueIn(tx: Transaction, actor: Actor, principalId: string, ask: { readonly rateLimitPerMinute: number; readonly expiresAt: Date | null }, integrationId: string): Promise<IssuedKey> {
    await this.requireIntegrationPrincipal(tx, principalId);
    const now = this.clock.now();
    if (!Number.isInteger(ask.rateLimitPerMinute) || ask.rateLimitPerMinute < 1 || ask.rateLimitPerMinute > 600) throw new ApiCredentialInvalidError('/rateLimitPerMinute', 'RATE_LIMIT_RANGE');
    const latest = new Date(now.getTime() + KEY_MAX_LIFE_DAYS * DAY_MS);
    if (ask.expiresAt !== null && (ask.expiresAt.getTime() <= now.getTime() || ask.expiresAt.getTime() > latest.getTime())) throw new ApiCredentialInvalidError('/expiresAt', 'EXPIRY_RANGE');
    return this.issue(tx, actor, principalId, ask.rateLimitPerMinute, ask.expiresAt ?? latest, null, integrationId);
  }

  /**
   * Rotates a key: a new key with the same limit and expiry, and the old one ended after the 24-hour grace (or its
   * own end, if sooner). A key already replaced or ended is refused (422 `API_CREDENTIAL_ENDED`).
   */
  async rotateIn(tx: Transaction, actor: Actor, credentialId: string, principalIds: readonly string[], integrationId: string): Promise<IssuedKey> {
    const old = await this.visible(tx, credentialId, principalIds, true);
    const now = this.clock.now();
    if (old.replacedById !== null || this.ended(old, now)) throw new ApiCredentialEndedError(`key ${credentialId} has ended or was replaced`);
    const issued = await this.issue(tx, actor, old.principalId, old.rateLimitPerMinute, old.expiresAt, old.id, integrationId);
    await this.store.endCredential(tx, old.id, { at: rotationEnd(old.revokedAt, old.expiresAt, now), reason: 'rotated', replacedById: issued.record.id }, actor.principalId, now);
    return issued;
  }

  /** Revokes a key now, a rotated key's grace included. A key already ended is refused (422 `API_CREDENTIAL_ENDED`). */
  async revokeIn(tx: Transaction, actor: Actor, credentialId: string, principalIds: readonly string[], reason: string, integrationId: string): Promise<ApiCredentialRecord> {
    const old = await this.visible(tx, credentialId, principalIds, true);
    const now = this.clock.now();
    if (this.ended(old, now)) throw new ApiCredentialEndedError(`key ${credentialId} has ended`);
    await this.store.endCredential(tx, old.id, { at: now, reason, replacedById: old.replacedById }, actor.principalId, now);
    await this.audit.record(tx, {
      module: 'iam',
      action: 'API_KEY_REVOKED',
      entityType: 'ApiCredential',
      entityId: old.id,
      before: { revokedAt: old.revokedAt?.toISOString() ?? null },
      after: { revokedAt: now.toISOString() },
      metadata: { integrationId, principalId: old.principalId, keyPrefix: old.keyPrefix, reason },
    });
    return (await this.store.credential(tx, old.id, false))!;
  }

  /** One key of these principals, or 404 alike for a key of another integration and one that does not exist. */
  async findIn(tx: Transaction, credentialId: string, principalIds: readonly string[]): Promise<ApiCredentialRecord> {
    return this.visible(tx, credentialId, principalIds, false);
  }

  pageIn(tx: Transaction, principalIds: readonly string[], afterId: string | null, limit: number): Promise<ApiCredentialRecord[]> {
    return this.store.page(tx, principalIds, afterId, limit);
  }

  /**
   * Authenticates a presented key (ADR-0016): found by its prefix, its SHA-256 compared in constant time, then its end,
   * expiry and integration. Anything else answers REFUSED with no detail for the caller; a refusal of a key that
   * exists names it, so the guard can audit it (abuse case 77). The key itself is never logged.
   */
  authenticate(presented: string): Promise<KeyAuthentication> {
    const prefix = keyPrefixOf(presented);
    if (prefix === null) return Promise.resolve({ kind: 'REFUSED', reason: 'UNKNOWN', credentialId: null, principalId: null, keyPrefix: null });
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      const found = await this.store.byPrefix(tx, prefix);
      if (found === null) return { kind: 'REFUSED', reason: 'UNKNOWN', credentialId: null, principalId: null, keyPrefix: prefix };
      const now = this.clock.now();
      const refusal = keyRefusal({ secretMatches: timingSafeEqual(sha256(presented), found.keyHash), revokedAt: found.revokedAt, expiresAt: found.expiresAt, principalActive: found.principalActive }, now);
      if (refusal !== null) return { kind: 'REFUSED', reason: refusal, credentialId: found.id, principalId: found.principalId, keyPrefix: prefix };
      if (found.lastUsedAt === null || now.getTime() - found.lastUsedAt.getTime() >= LAST_USED_RESOLUTION_MS) await this.store.touch(tx, found.id, now);
      const actor: Actor = { principalId: found.principalId, kind: 'API_KEY', displayName: found.displayName, realm: null, sessionId: null, steppedUpAt: null };
      return { kind: 'ACCEPTED', actor, credentialId: found.id, rateLimitPerMinute: found.rateLimitPerMinute };
    });
  }

  /**
   * Audits a refused or over-limit key, or a key presented to an operation that takes none, on its own connection
   * (the request is refused): the key's prefix and why, never the key. The guard calls it at most once a minute per
   * key and reason.
   */
  async recordKeyRefusal(action: 'API_KEY_REFUSED' | 'API_KEY_RATE_LIMITED' | 'API_KEY_NOT_ACCEPTED', refusal: { readonly credentialId: string; readonly principalId: string; readonly keyPrefix: string; readonly reason: string; readonly operationId: string }): Promise<void> {
    try {
      await this.audit.recordDetached({
        module: 'iam',
        action,
        entityType: 'ApiCredential',
        entityId: refusal.credentialId,
        actorId: refusal.principalId,
        metadata: { keyPrefix: refusal.keyPrefix, reason: refusal.reason, operationId: refusal.operationId },
      });
    } catch (error) {
      this.logger.error({ credentialId: refusal.credentialId, action, err: error }, 'could not audit an API key refusal');
    }
  }

  private async issue(tx: Transaction, actor: Actor, principalId: string, rateLimitPerMinute: number, expiresAt: Date | null, rotatedFrom: string | null, integrationId: string): Promise<IssuedKey> {
    const now = this.clock.now();
    const keyPrefix = newPrefix();
    const secret = `${keyPrefix}.${randomBytes(SECRET_BYTES).toString('base64url')}`;
    const record: ApiCredentialRecord = { id: this.nextId(), principalId, keyPrefix, expiresAt, lastUsedAt: null, rateLimitPerMinute, revokedAt: null, replacedById: null, createdAt: now };
    await this.store.insertCredential(tx, { ...record, keyHash: sha256(secret) }, actor.principalId);
    await this.audit.record(tx, {
      module: 'iam',
      action: 'API_KEY_ISSUED',
      entityType: 'ApiCredential',
      entityId: record.id,
      before: null,
      after: { keyPrefix, rateLimitPerMinute, expiresAt: expiresAt?.toISOString() ?? null },
      metadata: { integrationId, principalId, rotatedFrom },
    });
    return { record, secret };
  }

  private ended(record: ApiCredentialRecord, now: Date): boolean {
    return (record.revokedAt !== null && record.revokedAt.getTime() <= now.getTime()) || (record.expiresAt !== null && record.expiresAt.getTime() <= now.getTime());
  }

  private async visible(tx: Transaction, credentialId: string, principalIds: readonly string[], lock: boolean): Promise<ApiCredentialRecord> {
    const found = await this.store.credential(tx, credentialId, lock);
    if (found === null || !principalIds.includes(found.principalId)) throw new NotFoundError(`api credential ${credentialId}`);
    return found;
  }

  private async requireIntegrationPrincipal(tx: Transaction, principalId: string): Promise<void> {
    if ((await this.store.principalKind(tx, principalId)) !== 'API_KEY') throw new NotFoundError(`integration principal ${principalId}`);
  }
}
