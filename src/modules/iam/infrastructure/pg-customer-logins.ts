import type { Transaction } from '../../../platform/database/unit-of-work';
import type { CustomerLoginRecord, CustomerLogins } from '../application/customer-logins';

const ERASED_NAME = 'Erased customer';
const REASON = 'Data-subject erasure';

export class PgCustomerLogins implements CustomerLogins {
  async describeIn(tx: Transaction, principalId: string): Promise<CustomerLoginRecord | null> {
    const { rows } = await tx.query<{ email: string | null; phone_e164: string | null; created_at: Date; last_login_at: Date | null }>(
      "SELECT email, phone_e164, created_at, last_login_at FROM iam.user_account WHERE principal_id = $1 AND realm = 'CUSTOMER' AND deleted_at IS NULL",
      [principalId],
    );
    const row = rows[0];
    return row === undefined ? null : { email: row.email, phone: row.phone_e164, createdAt: row.created_at.toISOString(), lastLoginAt: row.last_login_at?.toISOString() ?? null };
  }

  async eraseIn(tx: Transaction, principalId: string, actorId: string, now: Date, reason: string = REASON): Promise<void> {
    const { rows } = await tx.query<{ realm: string; deleted: boolean }>('SELECT realm, deleted_at IS NOT NULL AS deleted FROM iam.user_account WHERE principal_id = $1 FOR UPDATE', [principalId]);
    const account = rows[0];
    if (account === undefined) return;
    if (account.realm !== 'CUSTOMER') throw new Error(`principal ${principalId} is not a customer login; only a customer login is closed by an erasure`);
    if (!account.deleted) {
      await tx.query(
        `UPDATE iam.user_account
            SET email = 'erased-' || principal_id::text || '@erased.invalid', phone_e164 = NULL, password_hash = NULL, password_changed_at = NULL,
                must_change_password = false, totp_required = false, failed_attempts = 0, locked_until = NULL,
                updated_at = $2, updated_by = $3, deleted_at = $2, deleted_by = $3, delete_reason = $4, version = version + 1
          WHERE principal_id = $1`,
        [principalId, now, actorId, reason],
      );
    }
    await tx.query(
      `UPDATE iam.principal SET display_name = $4, status = 'DISABLED', updated_at = $2, updated_by = $3, version = version + 1
        WHERE id = $1 AND kind = 'USER' AND (display_name <> $4 OR status <> 'DISABLED')`,
      [principalId, now, actorId, ERASED_NAME],
    );
    await tx.query(
      `UPDATE iam.totp_credential SET updated_at = $2, updated_by = $3, deleted_at = $2, deleted_by = $3, delete_reason = $4, version = version + 1
        WHERE principal_id = $1 AND deleted_at IS NULL`,
      [principalId, now, actorId, reason],
    );
    await tx.query(
      `UPDATE iam.session SET user_agent = NULL, ip_created = NULL, device_label = NULL, revoked_at = $2, revoked_by = $3, revoke_reason = $4
        WHERE principal_id = $1 AND revoked_at IS NULL`,
      [principalId, now, actorId, reason],
    );
  }
}
