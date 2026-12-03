import type { Transaction } from '../../../platform/database/unit-of-work';
import type { ActiveStaff } from '../application/active-staff';
import type { PrincipalRef } from '../application/principal-names';

export class PgActiveStaff implements ActiveStaff {
  async list(tx: Transaction): Promise<readonly PrincipalRef[]> {
    const { rows } = await tx.query<{ id: string; display_name: string }>(
      `SELECT p.id, p.display_name
         FROM iam.principal p
         JOIN iam.user_account u ON u.principal_id = p.id
        WHERE p.kind = 'USER' AND p.status = 'ACTIVE' AND p.deleted_at IS NULL AND u.realm = 'STAFF'
        ORDER BY p.id`,
    );
    return rows.map((row) => ({ id: row.id, displayName: row.display_name }));
  }
}
