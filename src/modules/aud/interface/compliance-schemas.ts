import { z } from 'zod';

export const IdParam = z.uuid();

const Cursor = z.string().min(1).max(512);
const Limit = z.coerce.number().int().min(1).max(100).default(25);

export const RetentionPageQuery = z.strictObject({ cursor: Cursor.optional(), limit: Limit });

/** The contract's `RetentionPolicyUpdate`, strict: the version read, and at least the fields that change. */
export const RetentionPolicyUpdate = z.strictObject({
  version: z.number().int().min(1),
  retainMonths: z.number().int().min(1).max(1200).optional(),
  actionAfter: z.enum(['PURGE', 'ANONYMISE', 'ARCHIVE_OFFLINE', 'KEEP']).optional(),
  legalBasis: z.string().trim().min(1).max(300).optional(),
});

export const DataRequestListQuery = z.strictObject({
  status: z.enum(['RECEIVED', 'VERIFYING', 'PENDING_APPROVAL', 'IN_PROGRESS', 'COMPLETED', 'REJECTED']).optional(),
  kind: z.enum(['EXPORT', 'DELETION', 'CORRECTION']).optional(),
  cursor: Cursor.optional(),
  limit: Limit,
});

/** The contract's `DataSubjectRequestCreate`, strict. */
export const DataRequestCreate = z.strictObject({
  kind: z.enum(['EXPORT', 'DELETION', 'CORRECTION']),
  subjectType: z.enum(['CUSTOMER', 'SUPPLIER', 'INVESTOR', 'STAFF']),
  subjectId: z.uuid(),
  receivedVia: z.string().trim().min(1).max(200),
  receivedAt: z.iso.datetime({ offset: true }),
  note: z.string().trim().min(1).max(1000).optional(),
});

/** The contract's `IdentityVerification`, strict: how identity was checked, never the evidence itself. */
export const IdentityVerification = z.strictObject({
  method: z.enum(['REGISTERED_PHONE_CODE', 'PHOTO_ID_IN_PERSON', 'REGISTERED_EMAIL_LINK']),
  note: z.string().trim().min(1).max(500),
});

export const ReasonRequest = z.strictObject({ reason: z.string().trim().min(1).max(500) });

/** The contract's `SelfDataRequest`, strict. */
export const SelfDataRequest = z.strictObject({ kind: z.enum(['EXPORT', 'DELETION']) });
