/*
 * API's published events (docs/DOMAIN_MODEL.md section 5). Types only. Integrations and their keys publish none: every
 * change is audited (IAM's `API_KEY_ISSUED`, `API_KEY_REVOKED`, `API_SCOPE_SET`, `API_SCOPE_REFUSED`; API's integration
 * rows), and the daily exception report reads those audit rows (ADR-0112). Webhook endpoints are audited the same way
 * (`WEBHOOK_ENDPOINT_SET`, `WEBHOOK_URL_REFUSED`, `WEBHOOK_SCOPE_REFUSED`, `WEBHOOK_REDELIVERED`, ADR-0113).
 */

/**
 * `api.WebhookDeliveryDead` v1: a webhook delivery failed its eighth attempt and is in the dead letter queue
 * (FR-API-009, docs/API.md section 14). No secret, URL or body: the delivery's ids and its last error only.
 */
export interface WebhookDeliveryDead {
  readonly deliveryId: string;
  readonly endpointId: string;
  readonly integrationId: string;
  readonly eventType: string;
  readonly eventId: string;
  readonly attempts: number;
  readonly lastError: string | null;
}
