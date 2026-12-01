import type { Transaction } from '../../../platform/database/unit-of-work';
import type { SealedValue } from '../../../platform/crypto/value-keys';
import type { AfterAttempt, DeliveryStatus } from '../domain/webhook-delivery';

export type EndpointStatus = 'ACTIVE' | 'PAUSED' | 'DISABLED_FAILING';

export interface EndpointRecord {
  readonly id: string;
  readonly integrationId: string;
  readonly url: string;
  readonly eventTypes: readonly string[];
  readonly status: EndpointStatus;
  readonly lastDeliveryAt: Date | null;
  readonly failingSince: Date | null;
  readonly version: number;
}

export interface DeliveryRecord {
  readonly id: string;
  readonly endpointId: string;
  readonly eventId: string;
  readonly eventType: string;
  readonly status: DeliveryStatus;
  readonly attempts: number;
  readonly nextAttemptAt: Date | null;
  readonly lastResponseStatus: number | null;
  readonly lastError: string | null;
  readonly deliveredAt: Date | null;
  readonly createdAt: Date;
}

/** A delivery the sender holds a claim on, with what it needs to send it: the body, the endpoint and its sealed secret. */
export interface ClaimedDelivery extends DeliveryRecord {
  readonly body: Readonly<Record<string, unknown>>;
  readonly url: string;
  readonly integrationId: string;
  readonly principalId: string;
  readonly secret: SealedValue;
}

/** An active endpoint of an active integration subscribed to an event type, with the integration's principal. */
export interface Subscriber {
  readonly endpointId: string;
  readonly integrationId: string;
  readonly principalId: string;
}

export const WEBHOOK_STORE = Symbol('WEBHOOK_STORE');

/** `api.webhook_endpoint` and `api.webhook_delivery`, in the caller's transaction (ADR-0008). */
export interface WebhookStore {
  insertEndpoint(tx: Transaction, record: EndpointRecord, secret: SealedValue, actorId: string, at: Date): Promise<void>;
  updateEndpoint(tx: Transaction, id: string, change: { readonly url: string; readonly eventTypes: readonly string[]; readonly status: EndpointStatus; readonly failingSince: Date | null }, actorId: string, at: Date): Promise<void>;
  findEndpoint(tx: Transaction, id: string, lock: boolean): Promise<EndpointRecord | null>;
  endpointsOf(tx: Transaction, integrationIds: readonly string[], after: string | null, limit: number): Promise<EndpointRecord[]>;
  endpointCounts(tx: Transaction, integrationIds: readonly string[]): Promise<ReadonlyMap<string, number>>;
  subscribers(tx: Transaction, eventType: string): Promise<Subscriber[]>;
  /** A new delivery; a second one of the same event to the same endpoint is ignored (false). */
  insertDelivery(tx: Transaction, delivery: { readonly id: string; readonly endpointId: string; readonly eventId: string; readonly eventType: string; readonly body: Readonly<Record<string, unknown>>; readonly payloadHash: Buffer; readonly at: Date }): Promise<boolean>;
  findDelivery(tx: Transaction, id: string, lock: boolean): Promise<DeliveryRecord | null>;
  deliveries(tx: Transaction, filter: { readonly endpointIds: readonly string[]; readonly status: DeliveryStatus | null }, after: string | null, limit: number): Promise<DeliveryRecord[]>;
  /** Due deliveries of active endpoints of active integrations, claimed with `token` until `until` (SKIP LOCKED). */
  claimDue(tx: Transaction, at: { readonly now: Date; readonly until: Date; readonly token: string; readonly limit: number }): Promise<ClaimedDelivery[]>;
  /** The attempt's outcome, written only while the claim is still `token`'s; false when it is not. */
  finishDelivery(tx: Transaction, id: string, token: string, after: AfterAttempt): Promise<boolean>;
  /** The claim given back without an attempt (the endpoint's circuit opened in this pass). */
  releaseClaim(tx: Transaction, id: string, token: string): Promise<void>;
  /** A dead delivery made due again, its attempts kept (redelivery). */
  requeue(tx: Transaction, id: string, at: Date): Promise<void>;
  /** Whether the endpoint's last `count` deliveries all died (fewer than `count` deliveries: false). */
  lastAllDead(tx: Transaction, endpointId: string, count: number): Promise<boolean>;
  /** An active endpoint disabled by the sender (DISABLED_FAILING); false when it was not active. */
  disableEndpoint(tx: Transaction, id: string, at: Date, actorId: string): Promise<boolean>;
}

export const ADDRESS_RESOLVER = Symbol('ADDRESS_RESOLVER');

/** Every address a host name resolves to now (A and AAAA); none when it does not resolve. Never cached. */
export interface AddressResolver {
  resolve(host: string): Promise<string[]>;
}

export const WEBHOOK_TRANSPORT = Symbol('WEBHOOK_TRANSPORT');

export interface WebhookRequest {
  /** The URL as saved, for the path, the port and the Host header and TLS name. */
  readonly host: string;
  readonly port: number;
  readonly path: string;
  /** The address that was checked: the connection is made to it and nowhere else (SC-19). */
  readonly address: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/** The outbound HTTP POST (FR-API-011's port shape): never follows a redirect; times out; reads a bounded answer. */
export interface WebhookTransport {
  post(request: WebhookRequest): Promise<{ readonly kind: 'ANSWERED'; readonly status: number } | { readonly kind: 'NO_ANSWER'; readonly error: string }>;
}
