import type { Transaction } from '../../../platform/database/unit-of-work';
import type { SubjectActivitySource } from '../../../platform/privacy/personal-data';

/**
 * PAY's answer for a customer's retention (ADR-0122): a customer with a payment received, created or changed since the
 * cutoff, one still pending, or store credit the farm still holds for them, whatever its age.
 */
export const PAY_CUSTOMER_ACTIVITY: SubjectActivitySource = {
  name: 'pay',
  subjectType: 'CUSTOMER',
  async activeIn(tx: Transaction, subjectIds: readonly string[], since: Date): Promise<ReadonlySet<string>> {
    if (subjectIds.length === 0) return new Set();
    const { rows } = await tx.query<{ customer_id: string }>(
      `SELECT customer_id FROM pay.payment
        WHERE customer_id = ANY($1::uuid[]) AND (received_at >= $2 OR created_at >= $2 OR updated_at >= $2 OR status = 'PENDING')
       UNION
       SELECT customer_id FROM pay.store_credit_balance WHERE customer_id = ANY($1::uuid[]) AND (balance_pesewas > 0 OR updated_at >= $2)`,
      [subjectIds, since],
    );
    return new Set(rows.map((r) => r.customer_id));
  },
};
