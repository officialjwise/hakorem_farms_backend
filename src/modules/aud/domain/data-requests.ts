import { toBusinessDate } from '@hakorem/kernel';

export type DataRequestKind = 'EXPORT' | 'DELETION' | 'CORRECTION';
export type DataRequestStatus = 'RECEIVED' | 'VERIFYING' | 'PENDING_APPROVAL' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED';
export type RetentionAction = 'PURGE' | 'ANONYMISE' | 'ARCHIVE_OFFLINE' | 'KEEP';

/**
 * The days within which a request is answered: 30, inside the 40 the Act allows (Act 843 section 35(10), COMPLIANCE
 * section 5.3), counted in Africa/Accra calendar days from the day it was received.
 */
export const DATA_REQUEST_DUE_DAYS = 30;

/** A category a deletion request cannot remove is kept at least this long (COMPLIANCE section 7: six years and more). */
export const STATUTORY_MINIMUM_MONTHS = 84;

const MILLISECONDS_PER_DAY = 86_400_000;

/** The date a request received at this instant is due by. */
export function dueByOf(receivedAt: Date): string {
  const received = new Date(`${toBusinessDate(receivedAt)}T00:00:00Z`);
  return new Date(received.getTime() + DATA_REQUEST_DUE_DAYS * MILLISECONDS_PER_DAY).toISOString().slice(0, 10);
}

/** Why a request cannot take a step: the detail codes of 422 `DATA_REQUEST_INVALID`. */
export type DataRequestRefusal =
  | 'RECEIVED_IN_FUTURE'
  | 'SUBJECT_UNKNOWN'
  | 'SUBJECT_ERASED'
  | 'SUBJECT_TYPE_NOT_HANDLED'
  | 'NOT_OPEN'
  | 'ALREADY_VERIFIED'
  | 'IDENTITY_NOT_VERIFIED'
  | 'PENDING_APPROVAL';

export type Judgement = { readonly ok: true } | { readonly ok: false; readonly refusal: DataRequestRefusal };

const OK: Judgement = { ok: true };
const refuse = (refusal: DataRequestRefusal): Judgement => ({ ok: false, refusal });

/** Identity is recorded once, on a request still received and not yet verified. */
export function judgeVerify(status: DataRequestStatus): Judgement {
  if (status === 'RECEIVED') return OK;
  if (status === 'VERIFYING') return refuse('ALREADY_VERIFIED');
  return refuse(status === 'PENDING_APPROVAL' ? 'PENDING_APPROVAL' : 'NOT_OPEN');
}

/** Nothing is released or changed for a requester whose identity no person has recorded (COMPLIANCE section 5.3). */
export function judgeProcess(status: DataRequestStatus): Judgement {
  if (status === 'VERIFYING') return OK;
  if (status === 'RECEIVED') return refuse('IDENTITY_NOT_VERIFIED');
  return refuse(status === 'PENDING_APPROVAL' ? 'PENDING_APPROVAL' : 'NOT_OPEN');
}

/** An open request may be rejected; one waiting on a deletion's approval is decided there first. */
export function judgeReject(status: DataRequestStatus): Judgement {
  if (status === 'RECEIVED' || status === 'VERIFYING') return OK;
  return refuse(status === 'PENDING_APPROVAL' ? 'PENDING_APPROVAL' : 'NOT_OPEN');
}

/** A retention policy as AUD judges a change to it. */
export interface PolicyShape {
  readonly retainMonths: number;
  readonly actionAfter: RetentionAction;
  readonly blocksDeletionRequest: boolean;
}

export type PolicyRefusal = 'STATUTORY_MINIMUM' | 'STATUTORY_ACTION';

/**
 * A category a deletion request cannot remove (a statutory or integrity duty) keeps at least 84 months and is only
 * archived offline or kept (COMPLIANCE section 7, DATA_CLASSIFICATION L-3; abuse case 88). The database holds the
 * same rule (`ck_retention_policy_statutory`).
 */
export function judgePolicy(policy: PolicyShape): PolicyRefusal[] {
  if (!policy.blocksDeletionRequest) return [];
  const refusals: PolicyRefusal[] = [];
  if (policy.retainMonths < STATUTORY_MINIMUM_MONTHS) refusals.push('STATUTORY_MINIMUM');
  if (policy.actionAfter !== 'ARCHIVE_OFFLINE' && policy.actionAfter !== 'KEEP') refusals.push('STATUTORY_ACTION');
  return refusals;
}

/**
 * The instant before which a policy's rows are past their period: `retainMonths` calendar months before `now`, in
 * UTC (Accra keeps UTC all year). A day missing from the shorter month falls back to its last day.
 */
export function retentionCutoff(now: Date, retainMonths: number): Date {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() - retainMonths;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(now.getUTCDate(), lastDay), now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds(), now.getUTCMilliseconds()));
}
