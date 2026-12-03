import type { Transaction } from '../../../platform/database/unit-of-work';
import type { SubjectActivitySource } from '../../../platform/privacy/personal-data';

/**
 * WHL's answer for a customer's retention (ADR-0122): a customer with a business account that is not closed or was
 * changed since the cutoff, or a standing order still active or paused, or changed since the cutoff.
 */
export const WHL_CUSTOMER_ACTIVITY: SubjectActivitySource = {
  name: 'whl',
  subjectType: 'CUSTOMER',
  async activeIn(tx: Transaction, subjectIds: readonly string[], since: Date): Promise<ReadonlySet<string>> {
    if (subjectIds.length === 0) return new Set();
    const { rows } = await tx.query<{ customer_id: string }>(
      `SELECT customer_id FROM whl.business_account
        WHERE customer_id = ANY($1::uuid[]) AND ((deleted_at IS NULL AND status <> 'CLOSED') OR created_at >= $2 OR updated_at >= $2)
       UNION
       SELECT customer_id FROM whl.standing_order
        WHERE customer_id = ANY($1::uuid[]) AND (status IN ('ACTIVE', 'PAUSED') OR created_at >= $2 OR updated_at >= $2)`,
      [subjectIds, since],
    );
    return new Set(rows.map((r) => r.customer_id));
  },
};
