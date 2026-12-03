import type { Transaction } from '../../../platform/database/unit-of-work';
import type { PrincipalRef } from './principal-names';

/**
 * The staff who can sign in now, by id and display name only (CR-068, A-465): RPT asks it which staff a scheduled report
 * may be sent to and judges each against the report's own permissions, for a caller who manages schedules but may not
 * read staff accounts (`iam.user.read`). Active, not deleted, staff realm only; never an email, a phone, a role or a
 * grant. Higher modules ask here rather than reading `iam.principal` (MODULE_BOUNDARIES 7).
 */
export interface ActiveStaff {
  list(tx: Transaction): Promise<readonly PrincipalRef[]>;
}

export const ACTIVE_STAFF = Symbol('ACTIVE_STAFF');
