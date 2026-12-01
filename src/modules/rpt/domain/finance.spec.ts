import { Money } from '@hakorem/kernel';
import { describe, expect, it } from 'vitest';
import { dailyExceptionsTable, NO_LEVY, statementTable, trialBalanceTable, vatReturn, type LevyRef, type TaxedLine } from './finance';

const VAT = 'levy-vat';
const NHIL = 'levy-nhil';
const GETFUND = 'levy-getfund';
const LEVIES: LevyRef[] = [
  { levyId: VAT, code: 'VAT', name: 'Value added tax', active: true },
  { levyId: NHIL, code: 'NHIL', name: 'National Health Insurance Levy', active: true },
  { levyId: GETFUND, code: 'GETFUND', name: 'GETFund Levy', active: true },
];
const line = (lineId: string, levyId: string, basePesewas: bigint, over: Partial<TaxedLine> = {}): TaxedLine => ({ lineId, levyId, direction: 'SALE', treatment: 'STANDARD', ratePercent: levyId === VAT ? '15.00' : '2.50', basePesewas, ...over });

describe('the VAT return', () => {
  it('states each levy from the ledger to the pesewa: output charged less credited, less input reclaimed net of reversals', () => {
    const result = vatReturn(
      LEVIES,
      [
        { levyId: VAT, outputCredit: 15_000n, outputDebit: 1_500n, inputDebit: 4_501n, inputCredit: 1n },
        { levyId: NHIL, outputCredit: 2_500n, outputDebit: 250n, inputDebit: 0n, inputCredit: 0n },
        { levyId: GETFUND, outputCredit: 2_500n, outputDebit: 250n, inputDebit: 0n, inputCredit: 0n },
      ],
      [line('l1', VAT, 100_000n), line('l1', NHIL, 100_000n), line('l1', GETFUND, 100_000n), line('c1', VAT, 10_000n, { direction: 'CREDIT' })],
    );
    expect(result.columns.map((c) => c.key)).toEqual([
      'levy',
      'levyName',
      'ratePercent',
      'taxableBasePesewas',
      'creditedBasePesewas',
      'outputTaxPesewas',
      'outputCreditedPesewas',
      'inputTaxPesewas',
      'inputReversedPesewas',
      'netDuePesewas',
      'netDueDirection',
    ]);
    expect(result.rows[0]).toEqual({
      levy: 'VAT',
      levyName: 'Value added tax',
      ratePercent: '15.00',
      taxableBasePesewas: 100_000,
      creditedBasePesewas: 10_000,
      outputTaxPesewas: 15_000,
      outputCreditedPesewas: 1_500,
      inputTaxPesewas: 4_501,
      inputReversedPesewas: 1,
      netDuePesewas: 9_000,
      netDueDirection: 'PAYABLE',
    });
    expect(result.rows.map((r) => [r['levy'], r['netDuePesewas'], r['netDueDirection']])).toEqual([
      ['VAT', 9_000, 'PAYABLE'],
      ['NHIL', 2_250, 'PAYABLE'],
      ['GETFUND', 2_250, 'PAYABLE'],
    ]);
    expect(result.totals).toEqual({
      taxableBasePesewas: 100_000,
      creditedBasePesewas: 10_000,
      zeroRatedSalesPesewas: 0,
      exemptSalesPesewas: 0,
      outputTaxPesewas: 20_000,
      outputCreditedPesewas: 2_000,
      inputTaxPesewas: 4_501,
      inputReversedPesewas: 1,
      netDuePesewas: 13_500,
      netDueDirection: 'PAYABLE',
    });
  });

  it('says a levy whose input exceeds its output is refundable, and one with nothing is nil, never a negative amount', () => {
    const result = vatReturn(LEVIES, [{ levyId: VAT, outputCredit: 100n, outputDebit: 0n, inputDebit: 301n, inputCredit: 0n }], []);
    expect(result.rows.map((r) => [r['levy'], r['netDuePesewas'], r['netDueDirection']])).toEqual([
      ['VAT', 201, 'REFUNDABLE'],
      ['NHIL', 0, 'NIL'],
      ['GETFUND', 0, 'NIL'],
    ]);
    expect(result.totals).toMatchObject({ netDuePesewas: 201, netDueDirection: 'REFUNDABLE' });
  });

  it('counts a line taxed by three levies once in the total base, and keeps zero-rated and exempt sales apart', () => {
    const lines = [
      line('l1', VAT, 7_000n),
      line('l1', NHIL, 7_000n),
      line('l1', GETFUND, 7_000n),
      line('z1', VAT, 3_000n, { treatment: 'ZERO_RATED', ratePercent: '0.00' }),
      line('z1', NHIL, 3_000n, { treatment: 'ZERO_RATED', ratePercent: '0.00' }),
      line('e1', VAT, 500n, { treatment: 'EXEMPT', ratePercent: '0.00' }),
      line('c1', VAT, 1_000n, { direction: 'CREDIT' }),
      line('c1', NHIL, 1_000n, { direction: 'CREDIT' }),
    ];
    const result = vatReturn(LEVIES, [], lines);
    expect(result.rows.map((r) => [r['levy'], r['taxableBasePesewas'], r['creditedBasePesewas']])).toEqual([
      ['VAT', 7_000, 1_000],
      ['NHIL', 7_000, 1_000],
      ['GETFUND', 7_000, 0],
    ]);
    expect(result.totals).toMatchObject({ taxableBasePesewas: 7_000, creditedBasePesewas: 1_000, zeroRatedSalesPesewas: 3_000, exemptSalesPesewas: 500 });
  });

  it('names the rate charged only when the period charged one rate for the levy', () => {
    const result = vatReturn(LEVIES, [], [line('l1', VAT, 100n), line('l2', VAT, 100n), line('l3', NHIL, 100n), line('l4', NHIL, 100n, { ratePercent: '2.00' })]);
    expect(result.rows.map((r) => r['ratePercent'])).toEqual(['15.00', null, null]);
  });

  it('lists a removed levy only while it has figures, and a ledger line naming no known levy on a row of its own', () => {
    const removed: LevyRef = { levyId: 'levy-old', code: 'COVID', name: 'COVID-19 Health Recovery Levy', active: false };
    expect(vatReturn([...LEVIES, removed], [], []).rows.map((r) => r['levy'])).toEqual(['VAT', 'NHIL', 'GETFUND']);
    expect(vatReturn([...LEVIES, removed], [{ levyId: 'levy-old', outputCredit: 10n, outputDebit: 0n, inputDebit: 0n, inputCredit: 0n }], []).rows.map((r) => r['levy'])).toEqual(['VAT', 'NHIL', 'GETFUND', 'COVID']);
    expect(vatReturn([...LEVIES, removed], [], [line('x', 'levy-old', 10n)]).rows.map((r) => r['levy'])).toEqual(['VAT', 'NHIL', 'GETFUND', 'COVID']);
    const stray = vatReturn(LEVIES, [{ levyId: null, outputCredit: 0n, outputDebit: 0n, inputDebit: 7n, inputCredit: 0n }, { levyId: 'unknown', outputCredit: 2n, outputDebit: 0n, inputDebit: 0n, inputCredit: 0n }], []);
    expect(stray.rows.at(-1)).toMatchObject({ levy: '', levyName: NO_LEVY, inputTaxPesewas: 7, outputTaxPesewas: 2, netDuePesewas: 5, netDueDirection: 'REFUNDABLE' });
  });

  it('carries the largest amount JSON holds exactly without losing a pesewa', () => {
    const max = Money.MAX_PESEWAS;
    const result = vatReturn(LEVIES, [{ levyId: VAT, outputCredit: max, outputDebit: 0n, inputDebit: 0n, inputCredit: 0n }], []);
    expect(result.rows[0]!['netDuePesewas']).toBe(Number(max));
  });
});

describe('the statement exports', () => {
  const statement = {
    sections: [
      { key: 'INCOME', label: 'Income', rows: [{ code: '4000', label: 'Sales', amount: 120_000n }, { code: '4210', label: 'Price variance', amount: -2_000n }], total: 118_000n },
      { key: 'GROSS_PROFIT', label: 'Gross profit', rows: [], total: -5n },
    ],
    checks: [
      { name: 'Income less costs equals net profit', passed: true },
      { name: 'Trial balance balanced for the period', passed: false },
    ],
  };

  it('prints each row without its sign and says which are negative, then each section’s total, then the checks', () => {
    const result = statementTable('PROFIT_AND_LOSS', statement);
    expect(result.columns.map((c) => c.key)).toEqual(['section', 'account', 'label', 'amountPesewas', 'isNegative']);
    expect(result.rows).toEqual([
      { section: 'Income', account: '4000', label: 'Sales', amountPesewas: 120_000, isNegative: 'No' },
      { section: 'Income', account: '4210', label: 'Price variance', amountPesewas: 2_000, isNegative: 'Yes' },
      { section: 'Income', account: null, label: 'Total income', amountPesewas: 118_000, isNegative: 'No' },
      { section: 'Gross profit', account: null, label: 'Gross profit', amountPesewas: 5, isNegative: 'Yes' },
      { section: 'Checks', account: null, label: 'Income less costs equals net profit: passed', amountPesewas: null, isNegative: null },
      { section: 'Checks', account: null, label: 'Trial balance balanced for the period: failed', amountPesewas: null, isNegative: null },
    ]);
    expect(result.totals).toBeNull();
    expect(statementTable('BALANCE_SHEET', statement).columns).toEqual(result.columns);
  });

  it('lists the trial balance’s accounts with any balance or movement, in code order, with every total and whether it balances', () => {
    const zero = { openingDebit: 0n, openingCredit: 0n, debit: 0n, credit: 0n, closingDebit: 0n, closingCredit: 0n };
    const result = trialBalanceTable(
      [
        { code: '4000', name: 'Sales', type: 'INCOME', ...zero, credit: 9_000n, closingCredit: 9_000n },
        { code: '1000', name: 'Till cash', type: 'ASSET', ...zero, openingDebit: 1n, debit: 9_000n, closingDebit: 9_001n },
        { code: '1500', name: 'Unused', type: 'ASSET', ...zero },
        { code: '2100', name: 'Output VAT', type: 'LIABILITY', ...zero, openingCredit: 1n, closingCredit: 1n },
      ],
      { openingDebit: 1n, openingCredit: 1n, debit: 9_000n, credit: 9_000n, closingDebit: 9_001n, closingCredit: 9_001n },
      true,
    );
    expect(result.rows.map((r) => r['account'])).toEqual(['1000', '2100', '4000']);
    expect(result.rows[0]).toEqual({
      account: '1000',
      accountName: 'Till cash',
      type: 'ASSET',
      openingDebitPesewas: 1,
      openingCreditPesewas: 0,
      periodDebitPesewas: 9_000,
      periodCreditPesewas: 0,
      closingDebitPesewas: 9_001,
      closingCreditPesewas: 0,
    });
    expect(result.totals).toEqual({ openingDebitPesewas: 1, openingCreditPesewas: 1, periodDebitPesewas: 9_000, periodCreditPesewas: 9_000, closingDebitPesewas: 9_001, closingCreditPesewas: 9_001, balanced: 'Yes' });
    expect(trialBalanceTable([], { ...zero }, false).totals).toMatchObject({ balanced: 'No' });
  });
});

describe('the daily exception report export', () => {
  it('lists the items in the report’s order, then its count lines, and counts and adds them up', () => {
    const result = dailyExceptionsTable(
      [
        { kind: 'SALE_VOID', severity: 'URGENT', raisedAt: '2026-11-15T10:00:00.000Z', actor: 'Kofi Mensah', subjectDocument: 'SALES_ORDER SO-DDW-000123', amountPesewas: 4_500n, summary: 'Sale voided after payment', abuseCases: [1, 3], review: null },
        { kind: 'BULK_EXPORT', severity: 'REVIEW', raisedAt: '2026-11-15T11:00:00.000Z', actor: null, subjectDocument: null, amountPesewas: null, summary: 'Customer list exported', abuseCases: [9], review: 'Reviewed by Ama Owusu: expected' },
      ],
      [{ code: 'TILL_SALES_WITHOUT_RECEIPT_TOKEN', count: 3, summary: '3 till sales sent no receipt token', abuseCases: [60] }],
    );
    expect(result.columns.map((c) => c.key)).toEqual(['line', 'kind', 'severity', 'raisedAt', 'actor', 'subjectDocument', 'count', 'amountPesewas', 'summary', 'abuseCases', 'review']);
    expect(result.rows.map((r) => [r['line'], r['kind'], r['count'], r['amountPesewas'], r['abuseCases']])).toEqual([
      ['ITEM', 'SALE_VOID', 1, 4_500, '1, 3'],
      ['ITEM', 'BULK_EXPORT', 1, null, '9'],
      ['COUNT', 'TILL_SALES_WITHOUT_RECEIPT_TOKEN', 3, null, '60'],
    ]);
    expect(result.rows[2]).toMatchObject({ severity: null, raisedAt: null, actor: null, summary: '3 till sales sent no receipt token', review: null });
    expect(result.totals).toEqual({ items: 2, amountPesewas: 4_500, counted: 3 });
    expect(dailyExceptionsTable([], []).totals).toEqual({ items: 0, amountPesewas: 0, counted: 0 });
  });
});
