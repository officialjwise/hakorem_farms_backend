import type { Transaction } from '../../../platform/database/unit-of-work';

/** What a storefront login holds about its customer: its identifiers and when it was used, never a secret. */
export interface CustomerLoginRecord {
  readonly email: string | null;
  readonly phone: string | null;
  readonly createdAt: string;
  readonly lastLoginAt: string | null;
}

/**
 * The customer realm's logins as personal data (ADR-0121, COMPLIANCE 5.3): MDM's customer holder reads a linked login
 * for an access request and closes it for an approved deletion, rather than touching `iam.*` itself (MODULE_BOUNDARIES
 * 7). Closing a login disables its principal, soft-deletes its account with the email and phone replaced by a marker
 * that names nobody, drops its password and second factor, and revokes its live sessions, clearing their address and
 * browser. Only a login of the customer realm is closed; a staff or investor principal is refused. The reason recorded
 * is a data-subject erasure unless the caller names another (a retention period ended, ADR-0122).
 */
export interface CustomerLogins {
  describeIn(tx: Transaction, principalId: string): Promise<CustomerLoginRecord | null>;
  eraseIn(tx: Transaction, principalId: string, actorId: string, now: Date, reason?: string): Promise<void>;
}

export const CUSTOMER_LOGINS = Symbol('CUSTOMER_LOGINS');
