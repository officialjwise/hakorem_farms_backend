import { Injectable } from '@nestjs/common';
import type { Transaction } from '../../../platform/database/unit-of-work';
import type { ExportLine, ExportPeriod, JournalExportStore } from '../application/journal-export';

/** The accounting export's reads, from FIN's published views `fin.pub_period_ref` and `fin.pub_journal_export_line` only. */
@Injectable()
export class PgJournalExportStore implements JournalExportStore {
  async period(tx: Transaction, id: string): Promise<ExportPeriod | null> {
    const { rows } = await tx.query<ExportPeriod>(
      `SELECT id, fiscal_year AS "fiscalYear", period_no AS "periodNo", start_date::text AS "startDate", end_date::text AS "endDate", status, version
         FROM fin.pub_period_ref WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async lines(tx: Transaction, periodId: string, branchId: string | null): Promise<ExportLine[]> {
    const { rows } = await tx.query<Omit<ExportLine, 'amountPesewas'> & { amountPesewas: string }>(
      `SELECT entry_no AS "entryNo", posting_date::text AS "postingDate", entry_kind AS "entryKind", event_code AS "eventCode", line_no AS "lineNo",
              account_code AS "accountCode", account_name AS "accountName", branch_id AS "branchId", side, amount_pesewas::text AS "amountPesewas"
         FROM fin.pub_journal_export_line
        WHERE period_id = $1 AND ($2::uuid IS NULL OR branch_id = $2::uuid)
        ORDER BY posting_date, entry_no, line_no`,
      [periodId, branchId],
    );
    return rows.map((r) => ({ ...r, amountPesewas: BigInt(r.amountPesewas) }));
  }
}
