import type { ResolutionPosting } from './reconciliation';

/** The approval kinds a payment or a check can wait on (IAM's `iam.approval_request.kind`, their policies seeded by migrations 0170 and 0178). */
export const REVERSAL_APPROVAL_KIND = 'PAYMENT_REVERSAL';
export const RESOLUTION_APPROVAL_KIND = 'RECONCILIATION_BREAK';

/** What a waiting approval would do once approved (CR-067). */
export type PendingAction = 'REVERSE_NOT_RECEIVED' | 'REVERSE_OTHER' | 'CONFIRM_RECEIVED' | 'HOLD_IN_SUSPENSE' | 'RESOLVE';

/** The reversal reason of an offline mobile money tender the provider never paid (A-282 (d)): the "not received" reversal. */
export const NOT_RECEIVED_REASON = 'MOBILE_MONEY_NOT_RECEIVED';

/** A reversal is "not received" for its own reason only; every other reason (a dishonoured cheque, an error) is another reversal. */
export function reversalAction(reasonCode: string): PendingAction {
  return reasonCode === NOT_RECEIVED_REASON ? 'REVERSE_NOT_RECEIVED' : 'REVERSE_OTHER';
}

/** A resolution confirms a tender as received (`VERIFIED`), holds money in suspense (`UNIDENTIFIED_RECEIPT`) or resolves with a note. */
export function resolutionAction(posting: ResolutionPosting): PendingAction {
  if (posting === 'VERIFIED') return 'CONFIRM_RECEIVED';
  if (posting === 'UNIDENTIFIED_RECEIPT') return 'HOLD_IN_SUSPENSE';
  return 'RESOLVE';
}

/**
 * The one waiting approval a record shows (A-429): its own first (a payment's reversal, a check's resolution), else the
 * oldest of those about it (a check's on its payment, its payment's reversal on a check), by when each was asked and
 * then by id; none when nothing waits.
 */
export function firstWaiting<T extends { readonly requestedAt: Date; readonly id: string }>(own: T | undefined, others: readonly T[]): T | null {
  if (own !== undefined) return own;
  const sorted = [...others].sort((a, b) => a.requestedAt.getTime() - b.requestedAt.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return sorted[0] ?? null;
}
