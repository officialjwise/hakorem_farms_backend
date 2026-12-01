import { Injectable } from '@nestjs/common';
import type { SealedValue } from '../../../platform/crypto/value-keys';
import type { Transaction } from '../../../platform/database/unit-of-work';
import type { ClaimedDelivery, DeliveryRecord, EndpointRecord, EndpointStatus, Subscriber, WebhookStore } from '../application/webhook-store';
import type { AfterAttempt, DeliveryStatus } from '../domain/webhook-delivery';

interface EndpointRow {
  id: string;
  integration_id: string;
  url: string;
  event_types: string[];
  status: EndpointStatus;
  last_delivery_at: Date | null;
  failing_since: Date | null;
  version: number;
}

interface DeliveryRow {
  id: string;
  endpoint_id: string;
  outbox_message_ref: string;
  event_type: string;
  status: DeliveryStatus;
  attempts: number;
  next_attempt_at: Date | null;
  last_response_status: number | null;
  last_error: string | null;
  delivered_at: Date | null;
  created_at: Date;
}

interface ClaimRow extends DeliveryRow {
  body: Record<string, unknown>;
  url: string;
  integration_id: string;
  principal_id: string;
  secret_enc: Buffer;
  secret_data_key: Buffer;
  secret_kek_version: number;
}

/** The last delivery's time is read from the deliveries, so a delivery never moves the endpoint's version. */
const ENDPOINT = `id, integration_id, url, event_types, status, failing_since, version,
  (SELECT max(d.delivered_at) FROM api.webhook_delivery d WHERE d.endpoint_id = webhook_endpoint.id) AS last_delivery_at`;
const DELIVERY = 'id, endpoint_id, outbox_message_ref, event_type, status, attempts, next_attempt_at, last_response_status, last_error, delivered_at, created_at';

const toEndpoint = (r: EndpointRow): EndpointRecord => ({
  id: r.id,
  integrationId: r.integration_id,
  url: r.url,
  eventTypes: r.event_types,
  status: r.status,
  lastDeliveryAt: r.last_delivery_at,
  failingSince: r.failing_since,
  version: r.version,
});

const toDelivery = (r: DeliveryRow): DeliveryRecord => ({
  id: r.id,
  endpointId: r.endpoint_id,
  eventId: r.outbox_message_ref,
  eventType: r.event_type,
  status: r.status,
  attempts: r.attempts,
  nextAttemptAt: r.next_attempt_at,
  lastResponseStatus: r.last_response_status,
  lastError: r.last_error,
  deliveredAt: r.delivered_at,
  createdAt: r.created_at,
});

/** `api.webhook_endpoint` and `api.webhook_delivery` in plain parameterised SQL. The sealed secret is read only by a claim. */
@Injectable()
export class PgWebhookStore implements WebhookStore {
  async insertEndpoint(tx: Transaction, record: EndpointRecord, secret: SealedValue, actorId: string, at: Date): Promise<void> {
    await tx.query(
      `INSERT INTO api.webhook_endpoint (id, integration_id, url, secret_enc, secret_data_key, secret_kek_version, event_types, status, created_at, created_by, updated_at, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $9, $10)`,
      [record.id, record.integrationId, record.url, secret.ciphertext, secret.wrappedKey, secret.kekVersion, record.eventTypes, record.status, at, actorId],
    );
  }

  async updateEndpoint(tx: Transaction, id: string, change: { readonly url: string; readonly eventTypes: readonly string[]; readonly status: EndpointStatus; readonly failingSince: Date | null }, actorId: string, at: Date): Promise<void> {
    await tx.query('UPDATE api.webhook_endpoint SET version = version + 1, url = $2, event_types = $3, status = $4, failing_since = $5, updated_at = $6, updated_by = $7 WHERE id = $1', [id, change.url, change.eventTypes, change.status, change.failingSince, at, actorId]);
  }

  async findEndpoint(tx: Transaction, id: string, lock: boolean): Promise<EndpointRecord | null> {
    const { rows } = await tx.query<EndpointRow>(`SELECT ${ENDPOINT} FROM api.webhook_endpoint WHERE id = $1 AND deleted_at IS NULL${lock ? ' FOR UPDATE' : ''}`, [id]);
    return rows[0] === undefined ? null : toEndpoint(rows[0]);
  }

  async endpointsOf(tx: Transaction, integrationIds: readonly string[], after: string | null, limit: number): Promise<EndpointRecord[]> {
    const { rows } = await tx.query<EndpointRow>(
      `SELECT ${ENDPOINT} FROM api.webhook_endpoint WHERE integration_id = ANY ($1::uuid[]) AND deleted_at IS NULL AND ($2::uuid IS NULL OR id > $2) ORDER BY id LIMIT $3`,
      [integrationIds, after, limit],
    );
    return rows.map(toEndpoint);
  }

  async endpointCounts(tx: Transaction, integrationIds: readonly string[]): Promise<ReadonlyMap<string, number>> {
    const { rows } = await tx.query<{ integration_id: string; n: number }>(
      'SELECT integration_id, count(*)::int AS n FROM api.webhook_endpoint WHERE integration_id = ANY ($1::uuid[]) AND deleted_at IS NULL GROUP BY integration_id',
      [integrationIds],
    );
    return new Map(rows.map((r) => [r.integration_id, r.n]));
  }

  async subscribers(tx: Transaction, eventType: string): Promise<Subscriber[]> {
    const { rows } = await tx.query<{ endpoint_id: string; integration_id: string; principal_id: string }>(
      `SELECT e.id AS endpoint_id, i.id AS integration_id, i.principal_id
         FROM api.webhook_endpoint e JOIN api.integration i ON i.id = e.integration_id
        WHERE $1 = ANY (e.event_types) AND e.status = 'ACTIVE' AND e.deleted_at IS NULL AND i.status = 'ACTIVE' AND i.deleted_at IS NULL
        ORDER BY e.id`,
      [eventType],
    );
    return rows.map((r) => ({ endpointId: r.endpoint_id, integrationId: r.integration_id, principalId: r.principal_id }));
  }

  async insertDelivery(tx: Transaction, d: { readonly id: string; readonly endpointId: string; readonly eventId: string; readonly eventType: string; readonly body: Readonly<Record<string, unknown>>; readonly payloadHash: Buffer; readonly at: Date }): Promise<boolean> {
    const { rowCount } = await tx.query(
      `INSERT INTO api.webhook_delivery (id, endpoint_id, outbox_message_ref, event_type, body, payload_hash, status, attempts, next_attempt_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', 0, $7, $7)
       ON CONFLICT (endpoint_id, outbox_message_ref) DO NOTHING`,
      [d.id, d.endpointId, d.eventId, d.eventType, d.body, d.payloadHash, d.at],
    );
    return rowCount === 1;
  }

  async findDelivery(tx: Transaction, id: string, lock: boolean): Promise<DeliveryRecord | null> {
    const { rows } = await tx.query<DeliveryRow>(`SELECT ${DELIVERY} FROM api.webhook_delivery WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [id]);
    return rows[0] === undefined ? null : toDelivery(rows[0]);
  }

  async deliveries(tx: Transaction, filter: { readonly endpointIds: readonly string[]; readonly status: DeliveryStatus | null }, after: string | null, limit: number): Promise<DeliveryRecord[]> {
    const { rows } = await tx.query<DeliveryRow>(
      `SELECT ${DELIVERY} FROM api.webhook_delivery
        WHERE endpoint_id = ANY ($1::uuid[]) AND ($2::text IS NULL OR status = $2) AND ($3::uuid IS NULL OR id > $3)
        ORDER BY id LIMIT $4`,
      [filter.endpointIds, filter.status, after, limit],
    );
    return rows.map(toDelivery);
  }

  async claimDue(tx: Transaction, at: { readonly now: Date; readonly until: Date; readonly token: string; readonly limit: number }): Promise<ClaimedDelivery[]> {
    const { rows } = await tx.query<ClaimRow>(
      `WITH due AS (
         SELECT d.id FROM api.webhook_delivery d
           JOIN api.webhook_endpoint e ON e.id = d.endpoint_id
           JOIN api.integration i ON i.id = e.integration_id
          WHERE d.status IN ('PENDING', 'FAILED') AND d.next_attempt_at <= $1 AND (d.claimed_until IS NULL OR d.claimed_until < $1)
            AND e.status = 'ACTIVE' AND e.deleted_at IS NULL AND i.status = 'ACTIVE' AND i.deleted_at IS NULL
          ORDER BY d.next_attempt_at, d.id
          LIMIT $4
          FOR UPDATE OF d SKIP LOCKED)
       UPDATE api.webhook_delivery d SET claim_token = $3, claimed_until = $2
         FROM due, api.webhook_endpoint e, api.integration i
        WHERE d.id = due.id AND e.id = d.endpoint_id AND i.id = e.integration_id
       RETURNING d.id, d.endpoint_id, d.outbox_message_ref, d.event_type, d.status, d.attempts, d.next_attempt_at, d.last_response_status, d.last_error,
                 d.delivered_at, d.created_at, d.body, e.url, e.integration_id, i.principal_id, e.secret_enc, e.secret_data_key, e.secret_kek_version`,
      [at.now, at.until, at.token, at.limit],
    );
    return rows
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .map((r) => ({
        ...toDelivery(r),
        body: r.body,
        url: r.url,
        integrationId: r.integration_id,
        principalId: r.principal_id,
        secret: { ciphertext: r.secret_enc, wrappedKey: r.secret_data_key, kekVersion: r.secret_kek_version },
      }));
  }

  async finishDelivery(tx: Transaction, id: string, token: string, after: AfterAttempt): Promise<boolean> {
    const { rowCount } = await tx.query(
      `UPDATE api.webhook_delivery SET status = $3, attempts = $4, next_attempt_at = $5, last_response_status = $6, last_error = $7, delivered_at = $8,
              claim_token = NULL, claimed_until = NULL
        WHERE id = $1 AND claim_token = $2`,
      [id, token, after.status, after.attempts, after.nextAttemptAt, after.lastResponseStatus, after.lastError, after.deliveredAt],
    );
    return rowCount === 1;
  }

  async releaseClaim(tx: Transaction, id: string, token: string): Promise<void> {
    await tx.query('UPDATE api.webhook_delivery SET claim_token = NULL, claimed_until = NULL WHERE id = $1 AND claim_token = $2', [id, token]);
  }

  async requeue(tx: Transaction, id: string, at: Date): Promise<void> {
    await tx.query("UPDATE api.webhook_delivery SET status = 'PENDING', next_attempt_at = $2, claim_token = NULL, claimed_until = NULL WHERE id = $1", [id, at]);
  }

  async lastAllDead(tx: Transaction, endpointId: string, count: number): Promise<boolean> {
    const { rows } = await tx.query<{ n: number; dead: number }>(
      `SELECT count(*)::int AS n, count(*) FILTER (WHERE status = 'DEAD')::int AS dead
         FROM (SELECT status FROM api.webhook_delivery WHERE endpoint_id = $1 ORDER BY id DESC LIMIT $2) last`,
      [endpointId, count],
    );
    return rows[0]!.n === count && rows[0]!.dead === count;
  }

  async disableEndpoint(tx: Transaction, id: string, at: Date, actorId: string): Promise<boolean> {
    const { rowCount } = await tx.query(
      "UPDATE api.webhook_endpoint SET version = version + 1, status = 'DISABLED_FAILING', failing_since = $2, updated_at = $2, updated_by = $3 WHERE id = $1 AND status = 'ACTIVE'",
      [id, at, actorId],
    );
    return rowCount === 1;
  }
}
