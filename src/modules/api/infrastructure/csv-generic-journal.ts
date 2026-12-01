import { writeSheet } from '../../../platform/spreadsheet/spreadsheet';
import type { AccountingExportAdapter, ExportFileLine } from '../application/accounting-export-store';
import { cedisCell } from '../domain/accounting-export';

/** The columns of `CSV_GENERIC_JOURNAL` version 1, in order (docs/API.md, the accounting export). */
export const CSV_GENERIC_JOURNAL_COLUMNS = [
  'entry_no',
  'posting_date',
  'entry_kind',
  'event_code',
  'line_no',
  'account_code',
  'account_name',
  'branch_code',
  'debit',
  'credit',
  'currency',
] as const;

/**
 * The neutral journal CSV (ADR-0114): one row per journal line, in the order FIN gives them, the amount in the debit or
 * the credit column as cedis to the pesewa and 0.00 in the other, the currency on every row. UTF-8 with a byte order
 * mark and CRLF lines (the platform's CSV writer), every cell neutralised against formula injection. No subledger party,
 * memo or entry description: nothing in it names a person.
 */
export class CsvGenericJournal implements AccountingExportAdapter {
  readonly format = 'CSV_GENERIC_JOURNAL' as const;
  readonly contentType = 'text/csv';
  readonly extension = 'csv';

  render(lines: readonly ExportFileLine[]): Buffer {
    const rows = lines.map((l) => [
      l.entryNo,
      l.postingDate,
      l.entryKind,
      l.eventCode ?? '',
      String(l.lineNo),
      l.accountCode,
      l.accountName,
      l.branchCode,
      cedisCell(l.side === 'D' ? l.amountPesewas : 0n),
      cedisCell(l.side === 'C' ? l.amountPesewas : 0n),
      'GHS',
    ]);
    return writeSheet('CSV', 'journal', [[...CSV_GENERIC_JOURNAL_COLUMNS], ...rows]);
  }
}
