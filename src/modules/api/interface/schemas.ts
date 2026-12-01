import { z } from 'zod';
import { ACCOUNTING_EXPORT_FORMATS } from '../domain/accounting-export';

/** API's request schemas, as contract/openapi.yaml publishes them; parsed at the boundary (SC-01). */
const Id = z.uuid();

export const IntegrationIdParam = Id;
export const ApiCredentialIdParam = Id;

export const IntegrationPageQuery = z.strictObject({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const ApiCredentialPageQuery = z.strictObject({
  integrationId: Id.optional(),
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

/** `IntegrationCreate`, with the optional whole branches of its scope (A-432). */
export const IntegrationCreate = z.strictObject({
  name: z.string().trim().min(1).max(120),
  ownerContact: z.string().trim().min(1).max(200),
  purpose: z.string().trim().min(1).max(500),
  roleIds: z.array(Id).min(1).max(20),
  branchIds: z.array(Id).min(1).max(50).optional(),
});

export const IntegrationUpdate = z.strictObject({
  version: z.number().int().min(1),
  ownerContact: z.string().trim().min(1).max(200).optional(),
  purpose: z.string().trim().min(1).max(500).optional(),
  roleIds: z.array(Id).min(1).max(20).optional(),
  branchIds: z.array(Id).min(1).max(50).optional(),
});

export const ReasonRequest = z.strictObject({ reason: z.string().trim().min(1).max(500) });

/** `ApiCredentialCreate`: the limit is checked against 1 to 600 by IAM, so the refusal names its rule (422). */
export const ApiCredentialCreate = z.strictObject({
  integrationId: Id,
  rateLimitPerMinute: z.number().int(),
  expiresAt: z.iso.datetime({ offset: true }).optional(),
});

export const WebhookEndpointIdParam = Id;
export const WebhookDeliveryIdParam = Id;

const EventTypes = z.array(z.string().min(1).max(80)).min(1).max(20);

/** `WebhookEndpointCreate`: the URL's rules (HTTPS, public addresses only) are judged by the handler, naming each (422). */
export const WebhookEndpointCreate = z.strictObject({
  url: z.string().trim().min(1).max(2_048),
  eventTypes: EventTypes,
});

export const WebhookEndpointUpdate = z.strictObject({
  version: z.number().int().min(1),
  url: z.string().trim().min(1).max(2_048).optional(),
  eventTypes: EventTypes.optional(),
  status: z.enum(['ACTIVE', 'PAUSED']).optional(),
});

export const WebhookDeliveryPageQuery = z.strictObject({
  endpointId: Id.optional(),
  status: z.enum(['PENDING', 'DELIVERED', 'FAILED', 'DEAD']).optional(),
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

/** `AccountingExportCreate` (FR-API-012): a period, the format an adapter writes, and one branch or (left out) every branch. */
export const AccountingExportCreate = z.strictObject({
  periodId: Id,
  format: z.enum(ACCOUNTING_EXPORT_FORMATS),
  branchId: Id.optional(),
});
