import type { Clock } from '@hakorem/kernel';
import { createUuidV7Generator } from '@hakorem/kernel';
import type { Logger } from 'pino';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import type { KeyRing } from '../../../platform/crypto/key-ring';
import { openWithOwnKey } from '../../../platform/crypto/value-keys';
import type { UnitOfWork } from '../../../platform/database/unit-of-work';
import type { DomainEvents } from '../../../platform/events/domain-events';
import { scrubString } from '../../../platform/logging/log-scrubber';
import type { Authoriser } from '../../iam';
import { catalogueEntry } from '../domain/event-catalogue';
import { afterAttempt, DISABLE_AFTER_DEAD, signatureHeader, unixSeconds, type AfterAttempt, type AttemptResult } from '../domain/webhook-delivery';
import { resolvedProblem, webhookTarget } from '../domain/webhook-url';
import type { WebhookDeliveryDead } from '../events';
import { mayRead } from './webhook-fanout';
import { secretBinding, secretPlace } from './webhooks';
import type { AddressResolver, ClaimedDelivery, WebhookStore, WebhookTransport } from './webhook-store';

export const WEBHOOK_DELIVERY_DEAD = 'api.WebhookDeliveryDead';
/** Deliveries one pass claims. */
export const SEND_BATCH = 25;
/** A claim outlives the slowest send of a pass: 25 sends of at most 10 seconds each, and some. */
export const CLAIM_LEASE_MS = 300_000;
const MAX_ERROR_LENGTH = 300;
export const USER_AGENT = 'HaKorem-Webhooks/1';

export interface SendPass {
  readonly claimed: number;
  readonly delivered: number;
  readonly failed: number;
  readonly dead: number;
  /** Given back unsent because their endpoint stopped answering earlier in the pass (the circuit opened). */
  readonly deferred: number;
  /** Sent nothing because the address was no longer public: the endpoint was disabled (abuse case 80). */
  readonly refused: number;
}

/**
 * Sends the queued webhook deliveries (FR-API-008, FR-API-009, ADR-0113), run by the worker every few seconds as the
 * Scheduler, never inside a business transaction. A pass claims due deliveries in one short transaction (SKIP LOCKED,
 * and a lease with a token only this pass knows). For each, outside any transaction, the endpoint's name is resolved
 * again and every address checked (SC-19: DNS rebinding), and the POST goes to the checked address, signed with the
 * endpoint's secret over the time and the raw body; the outcome is written in a second short transaction, only while
 * the claim is still this pass's. A failure is retried with backoff (SA-10) until the eighth attempt, then DEAD and
 * `api.WebhookDeliveryDead` published; an endpoint whose last 20 deliveries died is disabled. An address no longer
 * public disables the endpoint at once and is audited (abuse case 80); an event the integration may no longer read is
 * not sent at all (A-438). The first endpoint that does not answer in a pass has the rest of its deliveries handed
 * back for the next one. Every attempt is logged with its status and duration, never its URL, body or secret.
 */
export class WebhookSender {
  private readonly nextId: () => string;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly store: WebhookStore,
    private readonly authoriser: Authoriser,
    private readonly resolver: AddressResolver,
    private readonly transport: WebhookTransport,
    private readonly events: DomainEvents,
    private readonly audit: AuditTrail,
    private readonly keyRing: KeyRing,
    private readonly clock: Clock,
    private readonly logger: Logger,
    private readonly random: () => number = Math.random,
  ) {
    this.nextId = createUuidV7Generator(clock);
  }

  async run(system: { readonly kind: 'SYSTEM'; readonly principalId: string }): Promise<SendPass> {
    if (system.kind !== 'SYSTEM') throw new Error('the webhook sender runs as a SYSTEM principal only');
    const token = this.nextId();
    const now = this.clock.now();
    const claimed = await this.uow.run({ isolation: 'read committed' }, (tx) => this.store.claimDue(tx, { now, until: new Date(now.getTime() + CLAIM_LEASE_MS), token, limit: SEND_BATCH }));
    const pass = { claimed: claimed.length, delivered: 0, failed: 0, dead: 0, deferred: 0, refused: 0 };
    const silent = new Set<string>();
    for (const delivery of claimed) {
      if (silent.has(delivery.endpointId)) {
        await this.uow.run({ isolation: 'read committed' }, (tx) => this.store.releaseClaim(tx, delivery.id, token));
        pass.deferred += 1;
        continue;
      }
      const outcome = await this.sendOne(delivery, token, system.principalId);
      if (outcome.stopEndpoint) silent.add(delivery.endpointId);
      if (outcome.result.kind === 'REFUSED') pass.refused += 1;
      if (outcome.after?.status === 'DELIVERED') pass.delivered += 1;
      if (outcome.after?.status === 'FAILED') pass.failed += 1;
      if (outcome.after?.status === 'DEAD') pass.dead += 1;
    }
    return pass;
  }

  /** One delivery sent, or refused before sending; `stopEndpoint` when the rest of its endpoint's must wait. */
  private async sendOne(delivery: ClaimedDelivery, token: string, actorId: string): Promise<{ readonly result: AttemptResult; readonly after: AfterAttempt | null; readonly stopEndpoint: boolean }> {
    const parsed = webhookTarget(delivery.url);
    // Still readable by the integration where it happened? A test event carries no business data.
    const entry = catalogueEntry(delivery.eventType);
    if (entry !== undefined) {
      const branchId = typeof delivery.body['branchId'] === 'string' ? delivery.body['branchId'] : null;
      const readable = await this.uow.run({ isolation: 'read committed' }, (tx) => mayRead(this.authoriser, tx, delivery.principalId, entry.permission, branchId));
      if (!readable) return { ...(await this.finish(delivery, token, { kind: 'REFUSED', problem: 'the integration may no longer read this event' }, actorId, 0, true)), stopEndpoint: false };
    }
    let address: string | null = null;
    let problem: string | null = parsed.ok ? null : parsed.problem;
    if (parsed.ok) {
      const addresses = parsed.target.literal ? [parsed.target.host] : await this.resolver.resolve(parsed.target.host);
      problem = resolvedProblem(addresses);
      address = addresses[0] ?? null;
    }
    if (!parsed.ok || problem !== null || address === null) {
      const refused = problem ?? 'UNRESOLVED';
      await this.audit.recordDetached({
        module: 'api',
        action: 'WEBHOOK_URL_REFUSED',
        entityType: 'WebhookEndpoint',
        entityId: delivery.endpointId,
        actorId,
        metadata: { integrationId: delivery.integrationId, stage: 'SEND', problem: refused, host: parsed.ok ? parsed.target.host : null, deliveryId: delivery.id },
      });
      await this.uow.run({ isolation: 'read committed' }, (tx) => this.store.disableEndpoint(tx, delivery.endpointId, this.clock.now(), actorId));
      return { ...(await this.finish(delivery, token, { kind: 'REFUSED', problem: refused }, actorId, 0, false)), stopEndpoint: true };
    }
    const target = parsed.target;
    const rawBody = JSON.stringify(delivery.body);
    const secret = openWithOwnKey(this.keyRing, delivery.secret, secretPlace(delivery.endpointId), secretBinding(delivery.endpointId));
    const attempt = delivery.attempts + 1;
    const headers = {
      'Content-Type': 'application/json',
      'User-Agent': USER_AGENT,
      'X-HaKorem-Signature': signatureHeader(secret, unixSeconds(this.clock.now()), rawBody),
      'X-HaKorem-Event-Id': delivery.eventId,
      'X-HaKorem-Event-Type': delivery.eventType,
      'X-HaKorem-Delivery-Id': delivery.id,
      'X-HaKorem-Attempt': String(attempt),
    };
    const started = this.clock.now().getTime();
    const answer = await this.transport.post({ host: target.host, port: target.port, path: target.path, address, headers, body: rawBody });
    const result: AttemptResult = answer.kind === 'ANSWERED' ? answer : { kind: 'NO_ANSWER', error: scrubString(answer.error).slice(0, MAX_ERROR_LENGTH) };
    return { ...(await this.finish(delivery, token, result, actorId, this.clock.now().getTime() - started, false)), stopEndpoint: result.kind === 'NO_ANSWER' };
  }

  private async finish(delivery: ClaimedDelivery, token: string, result: AttemptResult, actorId: string, durationMs: number, final: boolean): Promise<{ readonly result: AttemptResult; readonly after: AfterAttempt | null }> {
    const now = this.clock.now();
    const computed = afterAttempt(delivery.attempts, result, now, this.random());
    // An event the integration may no longer read is never sent, so it is not retried either.
    const after: AfterAttempt = final ? { ...computed, status: 'DEAD', nextAttemptAt: null } : computed;
    const fields = { deliveryId: delivery.id, endpointId: delivery.endpointId, eventType: delivery.eventType, attempt: after.attempts, outcome: after.status, responseStatus: after.lastResponseStatus, durationMs };
    const written = await this.uow.run({ isolation: 'read committed' }, async (tx) => {
      if (!(await this.store.finishDelivery(tx, delivery.id, token, after))) return false;
      if (after.status === 'DEAD') {
        await this.events.publish<WebhookDeliveryDead>(tx, {
          type: WEBHOOK_DELIVERY_DEAD,
          subjectType: 'WebhookDelivery',
          subjectId: delivery.id,
          payload: { deliveryId: delivery.id, endpointId: delivery.endpointId, integrationId: delivery.integrationId, eventType: delivery.eventType, eventId: delivery.eventId, attempts: after.attempts, lastError: after.lastError },
        });
        if ((await this.store.lastAllDead(tx, delivery.endpointId, DISABLE_AFTER_DEAD)) && (await this.store.disableEndpoint(tx, delivery.endpointId, now, actorId))) {
          await this.audit.record(tx, { module: 'api', action: 'WEBHOOK_ENDPOINT_DISABLED', entityType: 'WebhookEndpoint', entityId: delivery.endpointId, actorId, after: { status: 'DISABLED_FAILING' }, metadata: { integrationId: delivery.integrationId, deadInARow: DISABLE_AFTER_DEAD } });
        }
      }
      return true;
    });
    if (!written) {
      this.logger.warn(fields, 'webhook attempt finished after its claim was lost; its outcome is not recorded');
      return { result, after: null };
    }
    if (after.status === 'DELIVERED') this.logger.info(fields, 'webhook delivered');
    else this.logger.warn({ ...fields, error: after.lastError }, after.status === 'DEAD' ? 'webhook delivery is dead' : 'webhook attempt failed; will retry');
    return { result, after };
  }
}
