import { createHash, randomBytes } from 'node:crypto';
import type { Clock } from '@hakorem/kernel';
import { createUuidV7Generator } from '@hakorem/kernel';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { Actor } from '../../../platform/context/request-context';
import { sealWithOwnKey } from '../../../platform/crypto/value-keys';
import type { KeyRing } from '../../../platform/crypto/key-ring';
import type { Transaction, UnitOfWork } from '../../../platform/database/unit-of-work';
import { InvalidStateTransitionError, NotFoundError, VersionConflictError } from '../../../platform/errors/api-error';
import type { Cursors } from '../../../platform/http/cursor';
import type { Idempotency, StoredResponse } from '../../../platform/idempotency/idempotency';
import type { Authoriser } from '../../iam';
import { catalogueEntry, EVENT_CATALOGUE, TEST_EVENT_TYPE, unknownEventTypes } from '../domain/event-catalogue';
import { canRedeliver, type DeliveryStatus } from '../domain/webhook-delivery';
import { resolvedProblem, webhookTarget, type WebhookUrlProblem } from '../domain/webhook-url';
import { WebhookScopeTooWideError, WebhookSecretShownOnceError, WebhookUrlNotAllowedError } from './errors';
import type { IntegrationReach } from './integration-reach';
import type { IntegrationRecord } from './integration-store';
import type { Page } from './integrations';
import type { AddressResolver, DeliveryRecord, EndpointRecord, EndpointStatus, WebhookStore } from './webhook-store';

export const WEBHOOK_READ = 'api.webhook.read';
export const WEBHOOK_MANAGE = 'api.webhook.manage';
export const EVENT_TYPES_READ = 'api.integration.read';

/** Where an endpoint's signing secret is sealed, and the row its data key is bound to (ADR-0022, ADR-0113). */
export const secretPlace = (id: string) => `api.webhook_endpoint.secret_enc:${id}`;
export const secretBinding = (id: string) => `api.webhook_endpoint.secret:${id}`;
const SECRET_BYTES = 32;
/** The form of an issued signing secret: this prefix, then 32 random bytes in base64url. */
const ISSUED_FORM = 'whsec_';

export interface EventTypeView {
  readonly type: string;
  readonly version: number;
  readonly description: string;
  readonly subscribable: boolean;
}

export interface WebhookEndpointView {
  readonly id: string;
  readonly integrationId: string;
  readonly url: string;
  readonly eventTypes: readonly string[];
  readonly status: EndpointStatus;
  readonly lastDeliveryAt: string | null;
  readonly failingSince: string | null;
  readonly version: number;
}

export interface WebhookEndpointCreatedView {
  readonly endpoint: WebhookEndpointView;
  readonly signingSecret: string;
}

export interface WebhookDeliveryView {
  readonly id: string;
  readonly endpointId: string;
  readonly eventType: string;
  readonly eventId: string;
  readonly status: DeliveryStatus;
  readonly attempts: number;
  readonly nextAttemptAt: string | null;
  readonly lastResponseStatus: number | null;
  readonly lastError: string | null;
  readonly deliveredAt: string | null;
  readonly createdAt: string;
}

export interface EndpointCreate {
  readonly url: string;
  readonly eventTypes: readonly string[];
}

export interface EndpointUpdate {
  readonly version: number;
  readonly url?: string | undefined;
  readonly eventTypes?: readonly string[] | undefined;
  readonly status?: 'ACTIVE' | 'PAUSED' | undefined;
}

/** The URL's check before any transaction opens: its form, then every address its name resolves to (SC-19). */
type UrlVerdict = { readonly ok: true; readonly url: string; readonly host: string } | { readonly ok: false; readonly problem: WebhookUrlProblem; readonly host: string | null };

/** The most endpoints one integration keeps; every list reads them all. */
const MAX_ENDPOINTS = 200;

export function endpointView(r: EndpointRecord): WebhookEndpointView {
  return {
    id: r.id,
    integrationId: r.integrationId,
    url: r.url,
    eventTypes: [...r.eventTypes],
    status: r.status,
    lastDeliveryAt: r.lastDeliveryAt?.toISOString() ?? null,
    failingSince: r.failingSince?.toISOString() ?? null,
    version: r.version,
  };
}

export function deliveryView(r: DeliveryRecord): WebhookDeliveryView {
  return {
    id: r.id,
    endpointId: r.endpointId,
    eventType: r.eventType,
    eventId: r.eventId,
    status: r.status,
    attempts: r.attempts,
    nextAttemptAt: r.nextAttemptAt?.toISOString() ?? null,
    lastResponseStatus: r.lastResponseStatus,
    lastError: r.lastError,
    deliveredAt: r.deliveredAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

/** The integration's principal as an actor, to ask the policy engine what it may read (never to act). */
export function integrationActor(record: IntegrationRecord): Actor {
  return { principalId: record.principalId, kind: 'API_KEY', displayName: record.name, realm: null, sessionId: null, steppedUpAt: null };
}

/**
 * Outbound webhook endpoints and their deliveries (FR-API-008 to FR-API-010, ADR-0113). An endpoint belongs to an
 * integration and is seen and changed only by someone who reaches that integration (A-432). Its URL is HTTPS and
 * reaches only public addresses, checked when saved (here) and when called (the sender); its events are only those the
 * integration may read at every one of its branches (A-438); its signing secret is answered once, sealed, and never
 * logged, audited or stored in a replayable answer. Refusals of a URL or of a subscription are audited on their own
 * connection, so they reach the daily exception report though the request rolls back (abuse cases 80 and 81).
 */
export class Webhooks {
  private readonly nextId: () => string;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly store: WebhookStore,
    private readonly reach: IntegrationReach,
    private readonly authoriser: Authoriser,
    private readonly resolver: AddressResolver,
    private readonly idempotency: Idempotency,
    private readonly audit: AuditTrail,
    private readonly keyRing: KeyRing,
    private readonly cursors: Cursors,
    private readonly clock: Clock,
  ) {
    this.nextId = createUuidV7Generator(clock);
  }

  listEventTypes(actor: Actor | undefined, q: { readonly cursor?: string | undefined; readonly limit: number }): Promise<Page<EventTypeView>> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, EVENT_TYPES_READ);
      const binding = { operationId: 'listEventTypes', principalId: actor!.principalId, filters: {} };
      const after = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['type']!;
      const rest = [...EVENT_CATALOGUE].sort((a, b) => a.type.localeCompare(b.type)).filter((e) => after === null || e.type > after);
      const rows = rest.slice(0, q.limit);
      const hasMore = rest.length > q.limit;
      return {
        data: rows.map((e) => ({ type: e.type, version: e.version, description: e.description, subscribable: true })),
        page: { nextCursor: hasMore ? this.cursors.encode(binding, { type: rows.at(-1)!.type }) : null, limit: q.limit, hasMore },
      };
    });
  }

  listEndpoints(actor: Actor | undefined, integrationId: string, q: { readonly cursor?: string | undefined; readonly limit: number }): Promise<Page<WebhookEndpointView>> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, WEBHOOK_READ);
      const integration = await this.reach.reachable(tx, actor!, WEBHOOK_READ, integrationId, false);
      const binding = { operationId: 'listWebhookEndpoints', principalId: actor!.principalId, filters: { integrationId: integration.id } };
      const after = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['id']!;
      const found = await this.store.endpointsOf(tx, [integration.id], after, q.limit + 1);
      const rows = found.slice(0, q.limit);
      const hasMore = found.length > q.limit;
      return { data: rows.map(endpointView), page: { nextCursor: hasMore ? this.cursors.encode(binding, { id: rows.at(-1)!.id }) : null, limit: q.limit, hasMore } };
    });
  }

  /** createWebhookEndpoint: 201 with the signing secret, once; a replay of the request is 422 `WEBHOOK_SECRET_SHOWN_ONCE`. */
  async create(actor: Actor | undefined, integrationId: string, body: EndpointCreate, key: string): Promise<StoredResponse<WebhookEndpointCreatedView>> {
    await this.authoriseFirst(actor);
    const verdict = await this.checkUrl(body.url);
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, WEBHOOK_MANAGE);
      const claim = await this.idempotency.claim(tx, { operationId: 'createWebhookEndpoint', principalId: actor!.principalId, key, request: { integrationId, ...body } });
      if (claim.kind === 'REPLAY') throw new WebhookSecretShownOnceError();
      const { record: integration, scope } = await this.reach.reachableWithScope(tx, actor!, WEBHOOK_MANAGE, integrationId, true);
      if (integration.status !== 'ACTIVE') throw new InvalidStateTransitionError(`integration ${integration.id} is suspended`);
      const url = await this.allowedUrl(verdict, integration.id, null);
      const eventTypes = await this.allowedEvents(tx, integration, scope.branchIds, body.eventTypes, null);
      const id = this.nextId();
      const now = this.clock.now();
      const secret = `${ISSUED_FORM}${randomBytes(SECRET_BYTES).toString('base64url')}`;
      const record: EndpointRecord = { id, integrationId: integration.id, url, eventTypes, status: 'ACTIVE', lastDeliveryAt: null, failingSince: null, version: 1 };
      await this.store.insertEndpoint(tx, record, sealWithOwnKey(this.keyRing, secret, secretPlace(id), secretBinding(id)), actor!.principalId, now);
      await this.audit.record(tx, {
        module: 'api',
        action: 'WEBHOOK_ENDPOINT_SET',
        entityType: 'WebhookEndpoint',
        entityId: id,
        before: null,
        after: { host: verdict.host, eventTypes: [...eventTypes], status: 'ACTIVE' },
        metadata: { integrationId: integration.id, change: 'CREATED' },
      });
      const endpoint = endpointView(record);
      await this.idempotency.complete(tx, claim.id, { status: 201, body: { endpoint } });
      return { status: 201, body: { endpoint, signingSecret: secret } };
    });
  }

  /** updateWebhookEndpoint: its URL, its events or its status; a URL and the whole subscription are checked again. */
  async update(actor: Actor | undefined, id: string, change: EndpointUpdate, key: string): Promise<StoredResponse<WebhookEndpointView>> {
    await this.authoriseFirst(actor);
    const verdict = change.url === undefined ? null : await this.checkUrl(change.url);
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, WEBHOOK_MANAGE);
      const claim = await this.idempotency.claim(tx, { operationId: 'updateWebhookEndpoint', principalId: actor!.principalId, key, request: { id, ...change } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<WebhookEndpointView>;
      const before = await this.store.findEndpoint(tx, id, true);
      if (before === null) throw new NotFoundError(`webhook endpoint ${id}`);
      const { record: integration, scope } = await this.reach.reachableWithScope(tx, actor!, WEBHOOK_MANAGE, before.integrationId, false).catch((error: unknown) => {
        throw error instanceof NotFoundError ? new NotFoundError(`webhook endpoint ${id}`) : error;
      });
      if (before.version !== change.version) throw new VersionConflictError(`webhook endpoint ${id} is at version ${String(before.version)}, not ${String(change.version)}`);
      const url = verdict === null ? before.url : await this.allowedUrl(verdict, integration.id, id);
      const eventTypes = await this.allowedEvents(tx, integration, scope.branchIds, change.eventTypes ?? before.eventTypes, id);
      const status = change.status ?? before.status;
      const now = this.clock.now();
      await this.store.updateEndpoint(tx, id, { url, eventTypes, status, failingSince: status === 'DISABLED_FAILING' ? before.failingSince : null }, actor!.principalId, now);
      await this.audit.record(tx, {
        module: 'api',
        action: 'WEBHOOK_ENDPOINT_SET',
        entityType: 'WebhookEndpoint',
        entityId: id,
        before: { host: webhookHost(before.url), eventTypes: [...before.eventTypes], status: before.status },
        after: { host: webhookHost(url), eventTypes: [...eventTypes], status },
        metadata: { integrationId: integration.id, change: 'UPDATED' },
      });
      const response = { status: 200, body: endpointView((await this.store.findEndpoint(tx, id, false))!) };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  /** testWebhookEndpoint: a signed test event queued for the next pass of the sender, answered PENDING. */
  test(actor: Actor | undefined, id: string, key: string): Promise<StoredResponse<WebhookDeliveryView>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, WEBHOOK_MANAGE);
      const claim = await this.idempotency.claim(tx, { operationId: 'testWebhookEndpoint', principalId: actor!.principalId, key, request: { id } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<WebhookDeliveryView>;
      const endpoint = await this.reachableEndpoint(tx, actor!, WEBHOOK_MANAGE, id, true);
      if (endpoint.status !== 'ACTIVE') throw new InvalidStateTransitionError(`webhook endpoint ${id} is ${endpoint.status}`);
      const now = this.clock.now();
      const deliveryId = this.nextId();
      const eventId = this.nextId();
      const body = { id: eventId, type: TEST_EVENT_TYPE, version: 1, occurredAt: now.toISOString(), recordedAt: now.toISOString(), branchId: null, subjectType: 'WebhookEndpoint', subjectId: id, payload: { message: 'A test event from HaKorem Farms. No business data.' } };
      await this.store.insertDelivery(tx, { id: deliveryId, endpointId: id, eventId, eventType: TEST_EVENT_TYPE, body, payloadHash: payloadHash(body), at: now });
      await this.audit.record(tx, { module: 'api', action: 'WEBHOOK_TEST', entityType: 'WebhookDelivery', entityId: deliveryId, after: { endpointId: id }, metadata: { integrationId: endpoint.integrationId } });
      const response = { status: 200, body: deliveryView((await this.store.findDelivery(tx, deliveryId, false))!) };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  listDeliveries(actor: Actor | undefined, q: { readonly endpointId?: string | undefined; readonly status?: DeliveryStatus | undefined; readonly cursor?: string | undefined; readonly limit: number }): Promise<Page<WebhookDeliveryView>> {
    return this.uow.run({ isolation: 'read committed' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, WEBHOOK_READ);
      const integrations = (await this.reach.visibleIn(tx, actor!, WEBHOOK_READ)).map((v) => v.record.id);
      let endpointIds = integrations.length === 0 ? [] : (await this.store.endpointsOf(tx, integrations, null, MAX_ENDPOINTS * integrations.length)).map((e) => e.id);
      if (q.endpointId !== undefined) endpointIds = endpointIds.filter((e) => e === q.endpointId!.toLowerCase());
      const binding = { operationId: 'listWebhookDeliveries', principalId: actor!.principalId, filters: { endpointId: q.endpointId ?? null, status: q.status ?? null } };
      const after = q.cursor === undefined ? null : this.cursors.decode(q.cursor, binding)['id']!;
      const found = endpointIds.length === 0 ? [] : await this.store.deliveries(tx, { endpointIds, status: q.status ?? null }, after, q.limit + 1);
      const rows = found.slice(0, q.limit);
      const hasMore = found.length > q.limit;
      return { data: rows.map(deliveryView), page: { nextCursor: hasMore ? this.cursors.encode(binding, { id: rows.at(-1)!.id }) : null, limit: q.limit, hasMore } };
    });
  }

  /**
   * redeliverWebhook: a dead delivery made due again with the same delivery id and event id, so a receiver that
   * deduplicates sees it once; anything not dead is 422 `INVALID_STATE_TRANSITION`. Every redelivery is audited and on
   * the daily exception report (abuse case 82). The sender checks its URL and its scope again before it goes.
   */
  redeliver(actor: Actor | undefined, deliveryId: string, key: string): Promise<StoredResponse<WebhookDeliveryView>> {
    return this.uow.run({ isolation: 'serializable' }, async (tx) => {
      await this.authoriser.authorise(tx, actor, WEBHOOK_MANAGE);
      const claim = await this.idempotency.claim(tx, { operationId: 'redeliverWebhook', principalId: actor!.principalId, key, request: { deliveryId } });
      if (claim.kind === 'REPLAY') return claim.response as StoredResponse<WebhookDeliveryView>;
      const delivery = await this.store.findDelivery(tx, deliveryId, true);
      if (delivery === null) throw new NotFoundError(`webhook delivery ${deliveryId}`);
      const endpoint = await this.reachableEndpoint(tx, actor!, WEBHOOK_MANAGE, delivery.endpointId, false).catch((error: unknown) => {
        throw error instanceof NotFoundError ? new NotFoundError(`webhook delivery ${deliveryId}`) : error;
      });
      if (!canRedeliver(delivery.status)) throw new InvalidStateTransitionError(`webhook delivery ${deliveryId} is ${delivery.status}; only a dead delivery is redelivered`);
      await this.store.requeue(tx, deliveryId, this.clock.now());
      await this.audit.record(tx, {
        module: 'api',
        action: 'WEBHOOK_REDELIVERED',
        entityType: 'WebhookDelivery',
        entityId: deliveryId,
        before: { status: delivery.status, attempts: delivery.attempts },
        after: { status: 'PENDING' },
        metadata: { integrationId: endpoint.integrationId, endpointId: endpoint.id, eventType: delivery.eventType, eventId: delivery.eventId },
      });
      const response = { status: 200, body: deliveryView((await this.store.findDelivery(tx, deliveryId, false))!) };
      await this.idempotency.complete(tx, claim.id, response);
      return response;
    });
  }

  /** Deny by default before anything is resolved: a caller without the permission makes the server look nothing up. */
  private async authoriseFirst(actor: Actor | undefined): Promise<void> {
    await this.uow.run({ isolation: 'read committed' }, (tx) => this.authoriser.authorise(tx, actor, WEBHOOK_MANAGE));
  }

  /** The URL's form and every address its name resolves to now; resolution happens outside any transaction. */
  private async checkUrl(raw: string): Promise<UrlVerdict> {
    const parsed = webhookTarget(raw);
    if (!parsed.ok) return { ok: false, problem: parsed.problem, host: null };
    const { target } = parsed;
    if (target.literal) return { ok: true, url: target.url, host: target.host };
    const problem = resolvedProblem(await this.resolver.resolve(target.host));
    return problem === null ? { ok: true, url: target.url, host: target.host } : { ok: false, problem, host: target.host };
  }

  /** A refused URL is audited on its own connection (abuse case 80) and answered 422 naming the rule, not the URL. */
  private async allowedUrl(verdict: UrlVerdict, integrationId: string, endpointId: string | null): Promise<string> {
    if (verdict.ok) return verdict.url;
    await this.audit.recordDetached({
      module: 'api',
      action: 'WEBHOOK_URL_REFUSED',
      entityType: 'WebhookEndpoint',
      entityId: endpointId,
      metadata: { integrationId, stage: 'SAVE', problem: verdict.problem, host: verdict.host },
    });
    throw new WebhookUrlNotAllowedError(verdict.problem);
  }

  /**
   * Every event type in the catalogue, and each one's permission held by the integration over the whole of every branch
   * it reaches (A-438): an endpoint is never a way to read what the integration's keys may not. A refusal is audited on
   * its own connection (abuse case 81) and names each type.
   */
  private async allowedEvents(tx: Transaction, integration: IntegrationRecord, branchIds: readonly string[], asked: readonly string[], endpointId: string | null): Promise<string[]> {
    const types = [...new Set(asked)].sort();
    const problems: { eventType: string; reason: 'UNKNOWN_EVENT' | 'NOT_IN_SCOPE' }[] = unknownEventTypes(types).map((eventType) => ({ eventType, reason: 'UNKNOWN_EVENT' }));
    for (const type of types) {
      const entry = catalogueEntry(type);
      if (entry === undefined) continue;
      const held = await this.reach.wholeBranches(tx, integrationActor(integration), entry.permission);
      if (branchIds.length === 0 || !branchIds.every((b) => held.has(b))) problems.push({ eventType: type, reason: 'NOT_IN_SCOPE' });
    }
    if (problems.length > 0) {
      await this.audit.recordDetached({
        module: 'api',
        action: 'WEBHOOK_SCOPE_REFUSED',
        entityType: 'WebhookEndpoint',
        entityId: endpointId,
        metadata: { integrationId: integration.id, problems },
      });
      throw new WebhookScopeTooWideError(problems);
    }
    return types;
  }

  private async reachableEndpoint(tx: Transaction, actor: Actor, permission: string, id: string, lock: boolean): Promise<EndpointRecord> {
    const endpoint = await this.store.findEndpoint(tx, id, lock);
    if (endpoint === null) throw new NotFoundError(`webhook endpoint ${id}`);
    try {
      await this.reach.reachable(tx, actor, permission, endpoint.integrationId, false);
    } catch (error) {
      throw error instanceof NotFoundError ? new NotFoundError(`webhook endpoint ${id}`) : error;
    }
    return endpoint;
  }
}

/** The host of a saved URL, the only part of it an audit row or a log line carries (a query string may hold a token). */
export function webhookHost(url: string): string {
  const parsed = webhookTarget(url);
  return parsed.ok ? parsed.target.host : 'unparsable';
}

/** SHA-256 of what is signed, as `api.webhook_delivery.payload_hash` keeps it. */
export function payloadHash(body: Readonly<Record<string, unknown>>): Buffer {
  return createHash('sha256').update(JSON.stringify(body), 'utf8').digest();
}
