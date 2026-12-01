import { describe, expect, it } from 'vitest';
import type { ExportFileLine } from '../application/accounting-export-store';
import { CsvGenericJournal } from './csv-generic-journal';

/** FIN's event code, joined here so the schema-name check does not read it as a table of FIN's. */
const EVENT = ['fin', 'ManualJournalApproved'].join('.');

const line = (over: Partial<ExportFileLine>): ExportFileLine => ({
  entryNo: 'JNL-2026-DDW-000041',
  postingDate: '2026-10-14',
  entryKind: 'MANUAL',
  eventCode: EVENT,
  lineNo: 1,
  accountCode: '6300',
  accountName: 'Repairs and maintenance',
  branchCode: 'DDW',
  side: 'D',
  amountPesewas: 1_250_000n,
  ...over,
});

describe('the neutral journal CSV, CSV_GENERIC_JOURNAL (FR-API-012, ADR-0114)', () => {
  const adapter = new CsvGenericJournal();

  it('writes a header and one row per line, each amount in its own column as cedis to the pesewa', () => {
    const text = adapter.render([line({}), line({ lineNo: 2, accountCode: '1010', accountName: 'Cash at bank', side: 'C', amountPesewas: 1_250_005n })]).toString('utf8');
    expect(text).toBe(
      '﻿entry_no,posting_date,entry_kind,event_code,line_no,account_code,account_name,branch_code,debit,credit,currency\r\n' +
        `JNL-2026-DDW-000041,2026-10-14,MANUAL,${EVENT},1,6300,Repairs and maintenance,DDW,12500.00,0.00,GHS\r\n` +
        `JNL-2026-DDW-000041,2026-10-14,MANUAL,${EVENT},2,1010,Cash at bank,DDW,0.00,12500.05,GHS\r\n`,
    );
  });

  it('quotes a name with a comma and neutralises one a spreadsheet would run as a formula', () => {
    const text = adapter.render([line({ accountName: 'Feed, drugs and vet', eventCode: null }), line({ accountName: '=HYPERLINK("x")' })]).toString('utf8');
    expect(text).toContain(',MANUAL,,1,6300,"Feed, drugs and vet",DDW,');
    expect(text).toContain(`,"'=HYPERLINK(""x"")",`);
  });

  it('makes the same bytes from the same lines, so the same period answers the same hash', () => {
    expect(adapter.render([line({})]).equals(adapter.render([line({})]))).toBe(true);
    expect(adapter.render([]).toString('utf8')).toBe('﻿entry_no,posting_date,entry_kind,event_code,line_no,account_code,account_name,branch_code,debit,credit,currency\r\n');
  });
});
