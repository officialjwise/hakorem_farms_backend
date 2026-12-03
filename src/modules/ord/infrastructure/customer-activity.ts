import type { Transaction } from '../../../platform/database/unit-of-work';
import type { SubjectActivitySource } from '../../../platform/privacy/personal-data';

/**
 * ORD's answer for a customer's retention (ADR-0122, DATA_CLASSIFICATION DC-20: 36 months after the last order): a
 * customer with an order placed, created or changed since the cutoff, or one not yet completed, cancelled or voided.
 */
export const ORD_CUSTOMER_ACTIVITY: SubjectActivitySource = {
  name: 'ord',
  subjectType: 'CUSTOMER',
  async activeIn(tx: Transaction, subjectIds: readonly string[], since: Date): Promise<ReadonlySet<string>> {
    if (subjectIds.length === 0) return new Set();
    const { rows } = await tx.query<{ customer_id: string }>(
      `SELECT DISTINCT customer_id FROM ord.sales_order
        WHERE customer_id = ANY($1::uuid[])
          AND (placed_at >= $2 OR created_at >= $2 OR updated_at >= $2 OR status NOT IN ('COMPLETED', 'CANCELLED', 'VOIDED'))`,
      [subjectIds, since],
    );
    return new Set(rows.map((r) => r.customer_id));
  },
};
