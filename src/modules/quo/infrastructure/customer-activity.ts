import type { Transaction } from '../../../platform/database/unit-of-work';
import type { SubjectActivitySource } from '../../../platform/privacy/personal-data';

/**
 * QUO's answer for a customer's retention (ADR-0122): a customer with a request for quote or a quote created or changed
 * since the cutoff, or one still open (a request not closed, a quote not yet declined, expired, converted or cancelled).
 */
export const QUO_CUSTOMER_ACTIVITY: SubjectActivitySource = {
  name: 'quo',
  subjectType: 'CUSTOMER',
  async activeIn(tx: Transaction, subjectIds: readonly string[], since: Date): Promise<ReadonlySet<string>> {
    if (subjectIds.length === 0) return new Set();
    const { rows } = await tx.query<{ customer_id: string }>(
      `SELECT customer_id FROM quo.rfq
        WHERE customer_id = ANY($1::uuid[]) AND (created_at >= $2 OR updated_at >= $2 OR status IN ('NEW', 'IN_PROGRESS', 'QUOTED'))
       UNION
       SELECT customer_id FROM quo.quote
        WHERE customer_id = ANY($1::uuid[]) AND (created_at >= $2 OR updated_at >= $2 OR status IN ('DRAFT', 'PENDING_APPROVAL', 'ISSUED', 'ACCEPTED'))`,
      [subjectIds, since],
    );
    return new Set(rows.map((r) => r.customer_id));
  },
};
