import { z } from 'zod';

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
