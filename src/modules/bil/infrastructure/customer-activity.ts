import type { Transaction } from '../../../platform/database/unit-of-work';
import type { SubjectActivitySource } from '../../../platform/privacy/personal-data';

/**
 * BIL's answer for a customer's retention (ADR-0122): a customer with a billing document created or changed since the
 * cutoff, a draft, or a document that still has money outstanding or refundable, whatever its age.
 */
export const BIL_CUSTOMER_ACTIVITY: SubjectActivitySource = {
  name: 'bil',
  subjectType: 'CUSTOMER',
  async activeIn(tx: Transaction, subjectIds: readonly string[], since: Date): Promise<ReadonlySet<string>> {
    if (subjectIds.length === 0) return new Set();
    const { rows } = await tx.query<{ customer_id: string }>(
      `SELECT DISTINCT d.customer_id FROM bil.billing_document d
         LEFT JOIN bil.document_settlement s ON s.billing_document_id = d.id
        WHERE d.customer_id = ANY($1::uuid[])
          AND (d.created_at >= $2 OR d.updated_at >= $2 OR d.status = 'DRAFT'
               OR COALESCE(s.outstanding_pesewas, 0) > 0 OR COALESCE(s.refundable_pesewas, 0) > 0)`,
      [subjectIds, since],
    );
    return new Set(rows.map((r) => r.customer_id));
  },
};
