import { describe, expect, it } from 'vitest';
import { cellText, columnHeader, pdfLines, sheetRows, totalLabel } from './report-files';
import { MAX_REPORT_DAYS, reportParameters } from './report-parameters';
import { BULK_EXPORT_ROWS, COLUMNS, customerList, isBulkExport, isReportCode, NO_CASHIER, ON_ACCOUNT, purchases, salesByCashier, salesSummary, type CompletedOrder } from './reports';

const TODAY = '2026-11-15';

describe('report parameters', () => {
  it('reads a period and a branch, the branch in lower case', () => {
    const read = reportParameters('SALES_SUMMARY', { from: '2026-11-01', to: '2026-11-15', branchId: '019A7A83-2AEF-79E3-9F1B-A708A7AE1FE6' }, TODAY);
    expect(read).toEqual({ ok: true, value: { from: '2026-11-01', to: '2026-11-15', branchId: '019a7a83-2aef-79e3-9f1b-a708a7ae1fe6' } });
    expect(reportParameters('PURCHASES', { from: '2026-11-15', to: '2026-11-15' }, TODAY)).toEqual({ ok: true, value: { from: '2026-11-15', to: '2026-11-15' } });
  });

  it('takes nothing for the customer list, and refuses anything given', () => {
    expect(reportParameters('CUSTOMER_LIST', {}, TODAY)).toEqual({ ok: true, value: {} });
    expect(reportParameters('CUSTOMER_LIST', { branchId: 'x' }, TODAY)).toEqual({ ok: false, error: { kind: 'SHAPE', field: '/parameters/branchId', message: 'CUSTOMER_LIST does not take branchId' } });
  });

  it('refuses an unknown key, a missing or impossible date and a branch that is not a UUID, by name', () => {
    expect(reportParameters('SALES_BY_CASHIER', { from: '2026-11-01', to: '2026-11-02', cashier: 'me' }, TODAY)).toMatchObject({ ok: false, error: { kind: 'SHAPE', field: '/parameters/cashier' } });
    expect(reportParameters('SALES_BY_CASHIER', { to: '2026-11-02' }, TODAY)).toMatchObject({ ok: false, error: { field: '/parameters/from' } });
    expect(reportParameters('SALES_BY_CASHIER', { from: '2026-02-30', to: '2026-11-02' }, TODAY)).toMatchObject({ ok: false, error: { field: '/parameters/from' } });
    expect(reportParameters('SALES_BY_CASHIER', { from: '2026-11-01', to: 20261102 }, TODAY)).toMatchObject({ ok: false, error: { field: '/parameters/to' } });
    expect(reportParameters('SALES_BY_CASHIER', { from: '2026-11-01', to: '2026-11-02', branchId: 'DDW' }, TODAY)).toMatchObject({ ok: false, error: { field: '/parameters/branchId' } });
    expect(reportParameters('SALES_BY_CASHIER', { from: '2026-11-01', to: '2026-11-02', branchId: 7 }, TODAY)).toMatchObject({ ok: false, error: { field: '/parameters/branchId' } });
  });

  it('refuses a period ending after today, starting after it ends, or longer than 92 days', () => {
    expect(reportParameters('SALES_SUMMARY', { from: '2026-11-15', to: '2026-11-16' }, TODAY)).toEqual({ ok: false, error: { kind: 'PERIOD', rules: [{ field: '/parameters/to', rule: 'IN_THE_FUTURE' }] } });
    expect(reportParameters('SALES_SUMMARY', { from: '2026-11-10', to: '2026-11-09' }, TODAY)).toEqual({ ok: false, error: { kind: 'PERIOD', rules: [{ field: '/parameters/from', rule: 'FROM_AFTER_TO' }] } });
    expect(MAX_REPORT_DAYS).toBe(92);
    expect(reportParameters('SALES_SUMMARY', { from: '2026-08-16', to: '2026-11-15' }, TODAY).ok).toBe(true);
    expect(reportParameters('SALES_SUMMARY', { from: '2026-08-15', to: '2026-11-15' }, TODAY)).toEqual({ ok: false, error: { kind: 'PERIOD', rules: [{ field: '/parameters/to', rule: 'PERIOD_TOO_LONG' }] } });
  });

  it('reads the VAT return as a period of at most 92 days ending by today', () => {
    expect(reportParameters('VAT_RETURN', { from: '2026-10-01', to: '2026-10-31' }, TODAY)).toEqual({ ok: true, value: { from: '2026-10-01', to: '2026-10-31' } });
    expect(reportParameters('VAT_RETURN', { from: '2026-11-01', to: '2026-11-16' }, TODAY)).toMatchObject({ ok: false, error: { kind: 'PERIOD' } });
  });

  it('reads the statements as their own operations do: any range from no later than to, a balance sheet as of any day', () => {
    const branch = '019a7a83-2aef-79e3-9f1b-a708a7ae1fe6';
    expect(reportParameters('PROFIT_AND_LOSS', { from: '2026-01-01', to: '2026-12-31', branchId: branch }, TODAY)).toEqual({ ok: true, value: { from: '2026-01-01', to: '2026-12-31', branchId: branch } });
    expect(reportParameters('TRIAL_BALANCE', { from: '2025-01-01', to: '2026-11-15' }, TODAY)).toEqual({ ok: true, value: { from: '2025-01-01', to: '2026-11-15' } });
    expect(reportParameters('TRIAL_BALANCE', { from: '2026-11-15', to: '2026-11-14' }, TODAY)).toEqual({ ok: false, error: { kind: 'PERIOD', rules: [{ field: '/parameters/from', rule: 'FROM_AFTER_TO' }] } });
    expect(reportParameters('PROFIT_AND_LOSS', { to: '2026-11-14' }, TODAY)).toMatchObject({ ok: false, error: { kind: 'SHAPE', field: '/parameters/from' } });
    expect(reportParameters('BALANCE_SHEET', { asOf: '2026-10-31' }, TODAY)).toEqual({ ok: true, value: { asOf: '2026-10-31' } });
    expect(reportParameters('BALANCE_SHEET', {}, TODAY)).toMatchObject({ ok: false, error: { kind: 'SHAPE', field: '/parameters/asOf' } });
    expect(reportParameters('BALANCE_SHEET', { asOf: '2026-10-31', to: '2026-10-31' }, TODAY)).toMatchObject({ ok: false, error: { kind: 'SHAPE', field: '/parameters/to' } });
  });

  it('reads the daily exception report as one day and a branch, as getDailyExceptionReport does', () => {
    expect(reportParameters('DAILY_EXCEPTIONS', { date: '2026-11-15' }, TODAY)).toEqual({ ok: true, value: { date: '2026-11-15' } });
    expect(reportParameters('DAILY_EXCEPTIONS', { date: '15/11/2026' }, TODAY)).toMatchObject({ ok: false, error: { kind: 'SHAPE', field: '/parameters/date' } });
    expect(reportParameters('DAILY_EXCEPTIONS', { from: '2026-11-15', to: '2026-11-15' }, TODAY)).toMatchObject({ ok: false, error: { kind: 'SHAPE', field: '/parameters/from' } });
  });
});

describe('the bulk export rule', () => {
  it('makes every export of a report marked bulk a bulk export, and any other one above 100 rows', () => {
    expect(BULK_EXPORT_ROWS).toBe(100);
    expect(isBulkExport(true, 0)).toBe(true);
    expect(isBulkExport(false, 100)).toBe(false);
    expect(isBulkExport(false, 101)).toBe(true);
  });

  it('knows the codes it answers', () => {
    expect(isReportCode('SALES_SUMMARY')).toBe(true);
    expect(isReportCode('STOCK_ON_HAND')).toBe(true);
    expect(isReportCode('NOT_A_REPORT')).toBe(false);
  });
});

const order = (orderId: string, grossPesewas: bigint, date = '2026-11-13', channel = 'POS'): CompletedOrder => ({ orderId, date, channel, grossPesewas });

describe('sales by day, channel and payment method', () => {
  it('puts a fully paid order under its method at its gross total', () => {
    const result = salesSummary([order('a', 38_830n)], [{ orderId: 'a', method: 'Cash', amountPesewas: 38_830n }]);
    expect(result.columns).toBe(COLUMNS.SALES_SUMMARY);
    expect(result.rows).toEqual([{ date: '2026-11-13', channel: 'POS', paymentMethod: 'Cash', orders: 1, grossPesewas: 38_830 }]);
    expect(result.totals).toEqual({ orders: 1, grossPesewas: 38_830 });
  });

  it('splits a split tender over its methods by what each paid, exactly, the order counted under both and once in the total', () => {
    const result = salesSummary([order('a', 94_000n)], [
      { orderId: 'a', method: 'MTN Mobile Money', amountPesewas: 50_000n },
      { orderId: 'a', method: 'Cash', amountPesewas: 44_000n },
    ]);
    expect(result.rows).toEqual([
      { date: '2026-11-13', channel: 'POS', paymentMethod: 'Cash', orders: 1, grossPesewas: 44_000 },
      { date: '2026-11-13', channel: 'POS', paymentMethod: 'MTN Mobile Money', orders: 1, grossPesewas: 50_000 },
    ]);
    expect(result.totals).toEqual({ orders: 1, grossPesewas: 94_000 });
  });

  it('never counts an overpayment as sales: the gross is allocated over the methods, the odd pesewa to the largest remainder', () => {
    // 10,001 paid 6,000 cash and 6,000 mobile money (12,000): each exact share is 5,000.5; the tie goes to the lower key, Cash.
    const result = salesSummary([order('a', 10_001n)], [
      { orderId: 'a', method: 'MTN Mobile Money', amountPesewas: 6_000n },
      { orderId: 'a', method: 'Cash', amountPesewas: 6_000n },
    ]);
    expect(result.rows.map((r) => [r['paymentMethod'], r['grossPesewas']])).toEqual([
      ['Cash', 5_001],
      ['MTN Mobile Money', 5_000],
    ]);
    expect(result.totals).toEqual({ orders: 1, grossPesewas: 10_001 });
  });

  it('adds what no cleared payment covers on account, and an unpaid order wholly on account', () => {
    const result = salesSummary([order('a', 29_300n, '2026-11-13', 'WHOLESALE'), order('b', 10_000n, '2026-11-13', 'WHOLESALE')], [{ orderId: 'a', method: 'Bank transfer', amountPesewas: 20_000n }]);
    expect(result.rows).toEqual([
      { date: '2026-11-13', channel: 'WHOLESALE', paymentMethod: 'Bank transfer', orders: 1, grossPesewas: 20_000 },
      { date: '2026-11-13', channel: 'WHOLESALE', paymentMethod: ON_ACCOUNT, orders: 2, grossPesewas: 19_300 },
    ]);
    expect(result.totals).toEqual({ orders: 2, grossPesewas: 39_300 });
  });

  it('adds two payments of one method together, and orders by date, channel and method', () => {
    const result = salesSummary([order('b', 45_000n, '2026-11-14', 'ONLINE'), order('a', 1_000n, '2026-11-13')], [
      { orderId: 'b', method: 'MTN Mobile Money', amountPesewas: 20_000n },
      { orderId: 'b', method: 'MTN Mobile Money', amountPesewas: 25_000n },
      { orderId: 'a', method: 'Cash', amountPesewas: 1_000n },
    ]);
    expect(result.rows.map((r) => [r['date'], r['channel'], r['paymentMethod'], r['grossPesewas']])).toEqual([
      ['2026-11-13', 'POS', 'Cash', 1_000],
      ['2026-11-14', 'ONLINE', 'MTN Mobile Money', 45_000],
    ]);
  });

  it('answers no rows and nil totals with no sales', () => {
    expect(salesSummary([], [])).toEqual({ columns: COLUMNS.SALES_SUMMARY, rows: [], totals: { orders: 0, grossPesewas: 0 } });
  });

  it('refuses to split an order over a payment that is not a size (a negative amount), rather than invent sales', () => {
    expect(() => salesSummary([order('a', 5_000n)], [{ orderId: 'a', method: 'Cash', amountPesewas: 10_000n }, { orderId: 'a', method: 'Refund', amountPesewas: -1n }])).toThrow(/cannot be split/);
  });

  it('keeps a free order with no payment on account at nil', () => {
    expect(salesSummary([order('a', 0n)], []).rows).toEqual([{ date: '2026-11-13', channel: 'POS', paymentMethod: ON_ACCOUNT, orders: 1, grossPesewas: 0 }]);
  });
});

describe('counter sales by cashier', () => {
  it('counts each cashier’s sales, voids and gross, by name, a sale with no cashier apart', () => {
    const names = new Map([
      ['k', 'Kwame Boadu'],
      ['a', 'Adwoa Darko'],
    ]);
    const result = salesByCashier(
      [
        { cashierId: 'a', grossPesewas: 912_400n },
        { cashierId: 'k', grossPesewas: 371_900n },
        { cashierId: null, grossPesewas: 1n },
        { cashierId: 'a', grossPesewas: 100n },
      ],
      ['a', 'v'],
      names,
    );
    const twins = salesByCashier([{ cashierId: 'b2', grossPesewas: 2n }, { cashierId: 'b1', grossPesewas: 1n }], [], new Map([['b1', 'Ama Mensah'], ['b2', 'Ama Mensah']]));
    expect(twins.rows.map((r) => r['grossPesewas'])).toEqual([1, 2]);
    expect(result.rows).toEqual([
      { cashier: 'Adwoa Darko', sales: 2, voids: 1, grossPesewas: 912_500 },
      { cashier: 'Kwame Boadu', sales: 1, voids: 0, grossPesewas: 371_900 },
      { cashier: NO_CASHIER, sales: 1, voids: 0, grossPesewas: 1 },
      { cashier: 'v', sales: 0, voids: 1, grossPesewas: 0 },
    ]);
    expect(result.totals).toEqual({ sales: 4, voids: 2, grossPesewas: 1_284_401 });
  });
});

describe('purchases', () => {
  it('lists receipts before invoices on a day, keeps credit notes apart in the totals', () => {
    const result = purchases([
      { date: '2026-11-11', kind: 'SUPPLIER_INVOICE', reference: 'KLT/INV/2026/0457', supplier: 'Kpone Livestock Traders', valuePesewas: 390_001n },
      { date: '2026-11-10', kind: 'GOODS_RECEIPT', reference: 'SEED-KLT-0457', supplier: 'Kpone Livestock Traders', valuePesewas: 390_001n },
      { date: '2026-11-11', kind: 'SUPPLIER_CREDIT_NOTE', reference: 'KLT/CN/0001', supplier: 'Kpone Livestock Traders', valuePesewas: 1_000n },
      { date: '2026-11-11', kind: 'GOODS_RECEIPT', reference: 'B', supplier: 'Awutu Poultry Farm', valuePesewas: 110_000n },
      { date: '2026-11-11', kind: 'GOODS_RECEIPT', reference: 'A', supplier: 'Awutu Poultry Farm', valuePesewas: 5n },
    ]);
    expect(result.rows.map((r) => [r['date'], r['kind'], r['reference']])).toEqual([
      ['2026-11-10', 'GOODS_RECEIPT', 'SEED-KLT-0457'],
      ['2026-11-11', 'GOODS_RECEIPT', 'A'],
      ['2026-11-11', 'GOODS_RECEIPT', 'B'],
      ['2026-11-11', 'SUPPLIER_INVOICE', 'KLT/INV/2026/0457'],
      ['2026-11-11', 'SUPPLIER_CREDIT_NOTE', 'KLT/CN/0001'],
    ]);
    expect(result.rows[0]).toEqual({ date: '2026-11-10', kind: 'GOODS_RECEIPT', reference: 'SEED-KLT-0457', supplier: 'Kpone Livestock Traders', valuePesewas: 390_001 });
    expect(result.totals).toEqual({ receivedPesewas: 500_006, invoicedPesewas: 390_001, creditedPesewas: 1_000 });
  });
});

describe('the customer list', () => {
  it('lists customers by name, then public id, with no totals', () => {
    const result = customerList([
      { publicId: 'cus_2', name: 'Nana Agyei', phone: null, tier: 'RETAIL' },
      { publicId: 'cus_9', name: 'Abena Owusu', phone: '+233200000301', tier: 'RETAIL' },
      { publicId: 'cus_1', name: 'Nana Agyei', phone: '+233200000303', tier: 'WHOLESALE' },
    ]);
    expect(result.rows.map((r) => r['publicId'])).toEqual(['cus_9', 'cus_1', 'cus_2']);
    expect(result.rows[2]).toEqual({ publicId: 'cus_2', name: 'Nana Agyei', phone: null, tier: 'RETAIL' });
    expect(result.totals).toBeNull();
  });
});

describe('a report as a file', () => {
  const result = purchases([{ date: '2026-11-10', kind: 'GOODS_RECEIPT', reference: '=HYPERLINK("x")', supplier: 'Awutu Poultry Farm', valuePesewas: 390_001n }]);

  it('prints pesewas as cedis with two decimals, and an absent figure empty', () => {
    expect(cellText({ key: 'v', label: 'V', type: 'PESEWAS' }, 390_001)).toBe('3900.01');
    expect(cellText({ key: 'v', label: 'V', type: 'PESEWAS' }, 0)).toBe('0.00');
    expect(cellText({ key: 'n', label: 'N', type: 'INTEGER' }, 4)).toBe('4');
    expect(cellText({ key: 'p', label: 'P', type: 'TEXT' }, null)).toBe('');
    expect(cellText({ key: 'p', label: 'P', type: 'TEXT' }, undefined)).toBe('');
    expect(cellText({ key: 'v', label: 'V', type: 'PESEWAS' }, 'n/a')).toBe('n/a');
    expect(columnHeader({ key: 'v', label: 'Value at cost', type: 'PESEWAS' })).toBe('Value at cost (GHS)');
  });

  it('lays the sheet out as header, rows, totals in the columns and the other totals by name', () => {
    expect(sheetRows(result)).toEqual([
      ['Date', 'Document', 'Reference', 'Supplier', 'Value at cost (GHS)'],
      ['2026-11-10', 'GOODS_RECEIPT', '=HYPERLINK("x")', 'Awutu Poultry Farm', '3900.01'],
      ['Total', '', '', '', ''],
      ['Received (GHS)', '3900.01'],
      ['Invoiced (GHS)', '0.00'],
      ['Credited (GHS)', '0.00'],
    ]);
    expect(totalLabel('orders')).toBe('Orders');
    expect(sheetRows(customerList([]))).toEqual([['Customer', 'Name', 'Phone', 'Tier']]);
    const sales = salesSummary([order('a', 5n)], [{ orderId: 'a', method: 'Cash', amountPesewas: 5n }]);
    expect(sheetRows(sales).at(-1)).toEqual(['Total', '', '', '1', '0.05']);
    expect(sheetRows({ columns: COLUMNS.SALES_BY_CASHIER, rows: [], totals: { note: null } }).at(-1)).toEqual(['Note', '']);
    expect(sheetRows({ columns: COLUMNS.SALES_BY_CASHIER, rows: [], totals: { heldPesewas: null } }).at(-1)).toEqual(['Held (GHS)', '']);
  });

  it('lays the PDF out as title, subtitle, header and rows, the totals in bold after a rule', () => {
    const lines = pdfLines('Purchases', ['Dodowa, 10 to 11 November 2026'], result);
    expect(lines.map((l) => (l.rule ? '---' : `${l.bold ? '*' : ''}${l.cells.join('|')}`))).toEqual([
      '*Purchases',
      'Dodowa, 10 to 11 November 2026',
      '---',
      '*Date|Document|Reference|Supplier|Value at cost (GHS)',
      '---',
      '2026-11-10|GOODS_RECEIPT|=HYPERLINK("x")|Awutu Poultry Farm|3900.01',
      '---',
      '*Total||||',
      '*Received (GHS)|3900.01',
      '*Invoiced (GHS)|0.00',
      '*Credited (GHS)|0.00',
    ]);
    expect(lines[0]!.size).toBe(14);
    expect(pdfLines('Customers', [], customerList([])).filter((l) => l.rule)).toHaveLength(2);
  });
});
