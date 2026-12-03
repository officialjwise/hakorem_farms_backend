import type { Clock } from '@hakorem/kernel';
import type { AuditTrail } from '../../../platform/audit/audit-trail';
import { currentActor } from '../../../platform/context/request-context';
import type { Transaction } from '../../../platform/database/unit-of-work';
import type { RetentionTarget } from '../../../platform/privacy/personal-data';

/** The reason an account anonymised by the retention job records (ADR-0122, DC-26). */
export const STAFF_RETENTION_REASON = 'Retention period ended';

function actorId(): string {
  const actor = currentActor();
  if (actor === undefined) throw new Error('an IAM retention target runs inside the scheduler, never without an actor');
  return actor.principalId;
}

/**
 * IAM's retention target for `SESSION` (ADR-0122, DATA_CLASSIFICATION DC-27: 12 months after a session's expiry, its
 * network details are anonymised). Clears the browser, the address it was opened from and the device label of every
 * session whose absolute expiry is before the cutoff, revoked or not; the session row, its times and its revocation
 * stay. Migration 0422 lets a revoked session lose those three values and nothing else. Returns the sessions cleared.
 */
export class SessionRetention implements RetentionTarget {
  readonly category = 'SESSION';
  readonly action = 'ANONYMISE' as const;

  async applyIn(tx: Transaction, cutoff: Date): Promise<number> {
    const { rowCount } = await tx.query(
      `UPDATE iam.session SET user_agent = NULL, ip_created = NULL, device_label = NULL
        WHERE absolute_expires_at < $1 AND (user_agent IS NOT NULL OR ip_created IS NOT NULL OR device_label IS NOT NULL)`,
      [cutoff],
    );
    return rowCount ?? 0;
  }
}

/**
 * IAM's retention target for `STAFF_ACCOUNT` (ADR-0122, DATA_CLASSIFICATION DC-26: while employed, then 12 months after
 * the account is disabled, then anonymised; grants and approvals are kept). A staff account whose principal was
 * disabled, and neither it nor its account changed or signed in since the cutoff, loses its email (replaced by a marker
 * that names nobody), phone, password and second factor, and its account is soft-deleted. The principal keeps its
 * display name, which every approval, posting and audit row it made is read by (A-481). Each account is audited with
 * its contact details sealed by the person's key. Returns the accounts anonymised.
 */
export class StaffAccountRetention implements RetentionTarget {
  readonly category = 'STAFF_ACCOUNT';
  readonly action = 'ANONYMISE' as const;

  constructor(
    private readonly audit: AuditTrail,
    private readonly clock: Clock,
  ) {}

  async applyIn(tx: Transaction, cutoff: Date): Promise<number> {
    const actor = actorId();
    const now = this.clock.now();
    const { rows } = await tx.query<{ principal_id: string; email: string | null; phone_e164: string | null }>(
      `SELECT u.principal_id, u.email, u.phone_e164
         FROM iam.user_account u JOIN iam.principal p ON p.id = u.principal_id
        WHERE u.realm = 'STAFF' AND u.deleted_at IS NULL AND p.kind = 'USER' AND p.status = 'DISABLED'
          AND p.updated_at < $1 AND u.updated_at < $1 AND (u.last_login_at IS NULL OR u.last_login_at < $1)
        ORDER BY u.principal_id FOR UPDATE OF u`,
      [cutoff],
    );
    for (const row of rows) {
      await tx.query(
        `UPDATE iam.user_account
            SET email = 'erased-' || principal_id::text || '@erased.invalid', phone_e164 = NULL, password_hash = NULL, password_changed_at = NULL,
                must_change_password = false, totp_required = false, failed_attempts = 0, locked_until = NULL,
                updated_at = $4, updated_by = $2, deleted_at = $4, deleted_by = $2, delete_reason = $3, version = version + 1
          WHERE principal_id = $1`,
        [row.principal_id, actor, STAFF_RETENTION_REASON, now],
      );
      await tx.query(
        `UPDATE iam.totp_credential SET updated_at = $4, updated_by = $2, deleted_at = $4, deleted_by = $2, delete_reason = $3, version = version + 1
          WHERE principal_id = $1 AND deleted_at IS NULL`,
        [row.principal_id, actor, STAFF_RETENTION_REASON, now],
      );
      await this.audit.record(tx, {
        module: 'iam',
        action: 'ANONYMISE',
        entityType: 'UserAccount',
        entityId: row.principal_id,
        before: { email: row.email, phone: row.phone_e164 },
        after: { reason: STAFF_RETENTION_REASON },
        subject: { type: 'STAFF', id: row.principal_id },
        personalFields: ['email', 'phone'],
      });
    }
    return rows.length;
  }
}
