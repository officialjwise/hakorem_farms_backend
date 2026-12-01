import type { Clock } from '@hakorem/kernel';
import { createUuidV7Generator } from '@hakorem/kernel';
import type { Transaction } from '../../../platform/database/unit-of-work';
import type { AsyncConsumer, EventEnvelope } from '../../../platform/events/domain-events';
import type { Authoriser } from '../../iam';
import { catalogueEntry, EVENT_CATALOGUE, receiverPayload } from '../domain/event-catalogue';
import { payloadHash } from './webhooks';
import type { WebhookStore } from './webhook-store';

/**
 * Whether the integration's principal may read an event where it happened: the permission held over the whole of the
 * event's branch, or anywhere for an event of no branch (a product of the catalogue). Deny by default.
 */
export async function mayRead(authoriser: Authoriser, tx: Transaction, principalId: string, permission: string, branchId: string | null): Promise<boolean> {
  const grants = await authoriser.scopes(tx, { principalId, kind: 'API_KEY', displayName: 'integration', realm: null, sessionId: null, steppedUpAt: null }, permission);
  return branchId === null ? grants.length > 0 : grants.some((g) => g.branchId === branchId && g.locationId === null);
}

/**
 * The outbound webhooks' consumer of the outbox (ADR-0010, ADR-0113, FR-API-008): a business transaction writes its
 * event to the outbox; after commit the dispatcher hands it here once, and one delivery is written per active endpoint
 * subscribed to it whose integration may read it where it happened, in the same transaction as the inbox row. The
 * delivery holds the receiver's body, the catalogue's fields only (A-438). The sender delivers it.
 */
export class WebhookFanout implements AsyncConsumer {
  readonly name = 'api.webhooks';
  readonly eventTypes = EVENT_CATALOGUE.map((e) => e.type);
  readonly isolation = 'read committed' as const;
  private readonly nextId: () => string;

  constructor(
    private readonly store: WebhookStore,
    private readonly authoriser: Authoriser,
    private readonly clock: Clock,
  ) {
    this.nextId = createUuidV7Generator(clock);
  }

  async handle(tx: Transaction, event: EventEnvelope): Promise<void> {
    const entry = catalogueEntry(event.type);
    if (entry === undefined) return;
    const body = {
      id: event.id,
      type: event.type,
      version: event.version,
      occurredAt: event.occurredAt.toISOString(),
      recordedAt: event.recordedAt.toISOString(),
      branchId: event.branchId,
      subjectType: event.subjectType,
      subjectId: event.subjectId,
      payload: receiverPayload(entry, event.payload as Record<string, unknown>),
    };
    const hash = payloadHash(body);
    for (const subscriber of await this.store.subscribers(tx, event.type)) {
      if (!(await mayRead(this.authoriser, tx, subscriber.principalId, entry.permission, event.branchId))) continue;
      await this.store.insertDelivery(tx, { id: this.nextId(), endpointId: subscriber.endpointId, eventId: event.id, eventType: event.type, body, payloadHash: hash, at: this.clock.now() });
    }
  }
}
