import type { Transaction } from '../../../platform/database/unit-of-work';
import type { PersonalDataRegistry, RetentionTarget } from '../../../platform/privacy/personal-data';
import type { CustomerLogins } from '../../iam';
import { RETENTION_REASON, type CustomerPersonalData } from './customer-personal-data';

/**
 * MDM's retention target for `CUSTOMER_PROFILE` (ADR-0122, DATA_CLASSIFICATION DC-20: while the customer is active,
 * plus 36 months after the last order, then anonymise). A customer is anonymised only when nothing of theirs moved
 * since the cutoff: the customer and every address unchanged, the storefront login unused, and no module that holds
 * their business answering for them (an order, a quote, a billing document, a payment, store credit, a business
 * account or a standing order, recent or still open). With no activity source registered it anonymises nobody. Each
 * customer is anonymised in place exactly as an erasure does (ADR-0121), audited with the reason, and no subject key
 * is destroyed: the audit trail keeps its own period (DC-28). Never a financial, stock, audit or document row.
 */
export class CustomerProfileRetention implements RetentionTarget {
  readonly category = 'CUSTOMER_PROFILE';
  readonly action = 'ANONYMISE' as const;

  constructor(
    private readonly registry: PersonalDataRegistry,
    private readonly customers: CustomerPersonalData,
    private readonly logins: CustomerLogins,
  ) {}

  async applyIn(tx: Transaction, cutoff: Date): Promise<number> {
    const sources = this.registry.activitySourcesOf('CUSTOMER');
    if (sources.length === 0) return 0;
    const { rows } = await tx.query<{ id: string; principal_id: string | null }>(
      `SELECT c.id, c.principal_id FROM mdm.customer c
        WHERE c.status <> 'ANONYMISED' AND c.created_at < $1 AND c.updated_at < $1
          AND NOT EXISTS (SELECT 1 FROM mdm.customer_address a WHERE a.customer_id = c.id AND (a.created_at >= $1 OR a.updated_at >= $1))
        ORDER BY c.id FOR UPDATE OF c`,
      [cutoff],
    );
    const quiet = new Set<string>();
    for (const row of rows) {
      const login = row.principal_id === null ? null : await this.logins.describeIn(tx, row.principal_id);
      const used = login !== null && (new Date(login.createdAt) >= cutoff || (login.lastLoginAt !== null && new Date(login.lastLoginAt) >= cutoff));
      if (!used) quiet.add(row.id);
    }
    for (const source of sources) {
      if (quiet.size === 0) break;
      for (const active of await source.activeIn(tx, [...quiet], cutoff)) quiet.delete(active);
    }
    for (const id of quiet) await this.customers.anonymiseIn(tx, id, RETENTION_REASON);
    return quiet.size;
  }
}
