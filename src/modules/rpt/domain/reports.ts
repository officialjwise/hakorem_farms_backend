import { allocate, Money } from '@hakorem/kernel';

/**
 * The reports runReport answers (FR-RPT-002 to FR-RPT-005, CR-018, ADR-0106): their codes, the columns each answers in
 * (the contract's named example of each, column for column), the parameters each takes, and the pure rules that turn
 * the published figures into rows and totals. Money is integer pesewas throughout; a split is `allocate`'s.
 */
export const REPORT_CODES = [
  'SALES_SUMMARY',
  'SALES_BY_CASHIER',
  'PURCHASES',
  'CUSTOMER_LIST',
  'STOCK_ON_HAND',
  'AGEING_STOCK',
  'EXPIRING_LOTS',
  'MORTALITY_RATE',
  'FEED_CONVERSION',
  'DELIVERY_PERFORMANCE',
  'VAT_RETURN',
  'PROFIT_AND_LOSS',
  'BALANCE_SHEET',
  'TRIAL_BALANCE',
  'DAILY_EXCEPTIONS',
  'EGG_SALES_BY_SHOP',
  'EGG_CRATE_MARGIN',
  'EGG_BREAKAGE',
  'EGG_STOCK_VALUATION',
] as const;
export type ReportCode = (typeof REPORT_CODES)[number];
export type ReportFormat = 'SCREEN' | 'PDF' | 'XLSX';
export type ColumnType = 'TEXT' | 'PESEWAS' | 'KG' | 'QUANTITY' | 'PERCENT' | 'DATE' | 'DATETIME' | 'INTEGER';
export type Cell = string | number | null;

export interface ReportColumn {
  readonly key: string;
  readonly label: string;
  readonly type: ColumnType;
}

/** The contract's `TabularResult`: rows keyed by column key, money as integer pesewas, and the totals over every row. */
export interface Tabular {
  readonly columns: readonly ReportColumn[];
  readonly rows: ReadonlyArray<Readonly<Record<string, Cell>>>;
  readonly totals: Readonly<Record<string, Cell>> | null;
}

export function isReportCode(code: string): code is ReportCode {
  return (REPORT_CODES as readonly string[]).includes(code);
}

/**
 * An export of more than this many rows is a bulk export (SRS SA-02 and FR-RPT-005, the more cautious of the two
 * readings, A-406): it needs `rpt.report.export.bulk` with a fresh step-up and lands on the daily exception report.
 */
export const BULK_EXPORT_ROWS = 100;

/** A report marked bulk (the customer list) is a bulk export at any size; any other above BULK_EXPORT_ROWS (A-405). */
export function isBulkExport(definitionIsBulk: boolean, rowCount: number): boolean {
  return definitionIsBulk || rowCount > BULK_EXPORT_ROWS;
}

/** The statement exports' columns: the amount without its sign, and whether it is negative, as the screens say it. */
const STATEMENT_COLUMNS: readonly ReportColumn[] = [
  { key: 'section', label: 'Section', type: 'TEXT' },
  { key: 'account', label: 'Account', type: 'TEXT' },
  { key: 'label', label: 'Line', type: 'TEXT' },
  { key: 'amountPesewas', label: 'Amount', type: 'PESEWAS' },
  { key: 'isNegative', label: 'Negative', type: 'TEXT' },
];

export const COLUMNS: Readonly<Record<ReportCode, readonly ReportColumn[]>> = {
  SALES_SUMMARY: [
    { key: 'date', label: 'Date', type: 'DATE' },
    { key: 'channel', label: 'Channel', type: 'TEXT' },
    { key: 'paymentMethod', label: 'Paid by', type: 'TEXT' },
    { key: 'orders', label: 'Orders', type: 'INTEGER' },
    { key: 'grossPesewas', label: 'Gross', type: 'PESEWAS' },
  ],
  SALES_BY_CASHIER: [
    { key: 'cashier', label: 'Cashier', type: 'TEXT' },
    { key: 'sales', label: 'Sales', type: 'INTEGER' },
    { key: 'voids', label: 'Voids', type: 'INTEGER' },
    { key: 'grossPesewas', label: 'Gross', type: 'PESEWAS' },
  ],
  PURCHASES: [
    { key: 'date', label: 'Date', type: 'DATE' },
    { key: 'kind', label: 'Document', type: 'TEXT' },
    { key: 'reference', label: 'Reference', type: 'TEXT' },
    { key: 'supplier', label: 'Supplier', type: 'TEXT' },
    { key: 'valuePesewas', label: 'Value at cost', type: 'PESEWAS' },
  ],
  CUSTOMER_LIST: [
    { key: 'publicId', label: 'Customer', type: 'TEXT' },
    { key: 'name', label: 'Name', type: 'TEXT' },
    { key: 'phone', label: 'Phone', type: 'TEXT' },
    { key: 'tier', label: 'Tier', type: 'TEXT' },
  ],
  STOCK_ON_HAND: [
    { key: 'location', label: 'Location', type: 'TEXT' },
    { key: 'product', label: 'Product', type: 'TEXT' },
    { key: 'qty', label: 'On hand', type: 'QUANTITY' },
    { key: 'uom', label: 'Unit', type: 'TEXT' },
    { key: 'valueAtCostPesewas', label: 'Value at cost', type: 'PESEWAS' },
  ],
  AGEING_STOCK: [
    { key: 'lot', label: 'Lot', type: 'TEXT' },
    { key: 'product', label: 'Product', type: 'TEXT' },
    { key: 'receivedOn', label: 'Received', type: 'DATE' },
    { key: 'ageDays', label: 'Age, days', type: 'INTEGER' },
    { key: 'qty', label: 'On hand', type: 'QUANTITY' },
    { key: 'valueAtCostPesewas', label: 'Value at cost', type: 'PESEWAS' },
  ],
  EXPIRING_LOTS: [
    { key: 'lot', label: 'Lot', type: 'TEXT' },
    { key: 'product', label: 'Product', type: 'TEXT' },
    { key: 'location', label: 'Location', type: 'TEXT' },
    { key: 'expiresOn', label: 'Expires', type: 'DATE' },
    { key: 'daysToExpiry', label: 'Days left', type: 'INTEGER' },
    { key: 'qty', label: 'On hand', type: 'QUANTITY' },
    { key: 'valueAtCostPesewas', label: 'Value at cost', type: 'PESEWAS' },
  ],
  MORTALITY_RATE: [
    { key: 'pen', label: 'Pen', type: 'TEXT' },
    { key: 'headKept', label: 'Head-days', type: 'INTEGER' },
    { key: 'deaths', label: 'Deaths', type: 'INTEGER' },
    { key: 'ratePerThousandHeadDays', label: 'Deaths per 1,000 head-days', type: 'QUANTITY' },
    { key: 'lossPesewas', label: 'Loss at cost', type: 'PESEWAS' },
  ],
  FEED_CONVERSION: [
    { key: 'pen', label: 'Pen', type: 'TEXT' },
    { key: 'batch', label: 'Batch', type: 'TEXT' },
    { key: 'feedKg', label: 'Feed eaten', type: 'KG' },
    { key: 'gainKg', label: 'Weight gained', type: 'KG' },
    { key: 'conversion', label: 'Feed per kg gained', type: 'TEXT' },
  ],
  DELIVERY_PERFORMANCE: [
    { key: 'driver', label: 'Driver', type: 'TEXT' },
    { key: 'deliveries', label: 'Deliveries', type: 'INTEGER' },
    { key: 'onTime', label: 'On time', type: 'INTEGER' },
    { key: 'onTimePercent', label: 'On time %', type: 'PERCENT' },
  ],
  VAT_RETURN: [
    { key: 'levy', label: 'Levy', type: 'TEXT' },
    { key: 'levyName', label: 'Name', type: 'TEXT' },
    { key: 'ratePercent', label: 'Rate %', type: 'PERCENT' },
    { key: 'taxableBasePesewas', label: 'Taxable sales', type: 'PESEWAS' },
    { key: 'creditedBasePesewas', label: 'Taxable sales credited', type: 'PESEWAS' },
    { key: 'outputTaxPesewas', label: 'Output tax charged', type: 'PESEWAS' },
    { key: 'outputCreditedPesewas', label: 'Output tax credited', type: 'PESEWAS' },
    { key: 'inputTaxPesewas', label: 'Input tax reclaimable', type: 'PESEWAS' },
    { key: 'inputReversedPesewas', label: 'Input tax reversed', type: 'PESEWAS' },
    { key: 'netDuePesewas', label: 'Net due', type: 'PESEWAS' },
    { key: 'netDueDirection', label: 'Due', type: 'TEXT' },
  ],
  PROFIT_AND_LOSS: STATEMENT_COLUMNS,
  BALANCE_SHEET: STATEMENT_COLUMNS,
  TRIAL_BALANCE: [
    { key: 'account', label: 'Account', type: 'TEXT' },
    { key: 'accountName', label: 'Name', type: 'TEXT' },
    { key: 'type', label: 'Type', type: 'TEXT' },
    { key: 'openingDebitPesewas', label: 'Opening debit', type: 'PESEWAS' },
    { key: 'openingCreditPesewas', label: 'Opening credit', type: 'PESEWAS' },
    { key: 'periodDebitPesewas', label: 'Debits', type: 'PESEWAS' },
    { key: 'periodCreditPesewas', label: 'Credits', type: 'PESEWAS' },
    { key: 'closingDebitPesewas', label: 'Closing debit', type: 'PESEWAS' },
    { key: 'closingCreditPesewas', label: 'Closing credit', type: 'PESEWAS' },
  ],
  DAILY_EXCEPTIONS: [
    { key: 'line', label: 'Line', type: 'TEXT' },
    { key: 'kind', label: 'Kind', type: 'TEXT' },
    { key: 'severity', label: 'Severity', type: 'TEXT' },
    { key: 'raisedAt', label: 'Raised', type: 'DATETIME' },
    { key: 'actor', label: 'Who', type: 'TEXT' },
    { key: 'subjectDocument', label: 'Document', type: 'TEXT' },
    { key: 'count', label: 'Count', type: 'INTEGER' },
    { key: 'amountPesewas', label: 'Amount', type: 'PESEWAS' },
    { key: 'summary', label: 'Summary', type: 'TEXT' },
    { key: 'abuseCases', label: 'Abuse cases', type: 'TEXT' },
    { key: 'review', label: 'Review', type: 'TEXT' },
  ],
  EGG_SALES_BY_SHOP: [
    { key: 'branch', label: 'Branch', type: 'TEXT' },
    { key: 'channel', label: 'Channel', type: 'TEXT' },
    { key: 'cratesSold', label: 'Crates sold', type: 'QUANTITY' },
    { key: 'looseEggsSold', label: 'Loose eggs sold', type: 'INTEGER' },
    { key: 'eggsSold', label: 'Eggs sold', type: 'INTEGER' },
    { key: 'netSalesPesewas', label: 'Net sales', type: 'PESEWAS' },
    { key: 'taxPesewas', label: 'Tax', type: 'PESEWAS' },
  ],
  EGG_CRATE_MARGIN: [
    { key: 'branch', label: 'Branch', type: 'TEXT' },
    { key: 'eggsSold', label: 'Eggs sold', type: 'INTEGER' },
    { key: 'cratesSold', label: 'Crates sold', type: 'QUANTITY' },
    { key: 'netSalesPesewas', label: 'Net sales', type: 'PESEWAS' },
    { key: 'costOfSalesPesewas', label: 'Cost of sales', type: 'PESEWAS' },
    { key: 'breakagePesewas', label: 'Breakage at cost', type: 'PESEWAS' },
    { key: 'pricePerCratePesewas', label: 'Price per crate', type: 'PESEWAS' },
    { key: 'costPerCratePesewas', label: 'Cost per crate after breakage', type: 'PESEWAS' },
    { key: 'marginPerCratePesewas', label: 'Margin per crate', type: 'PESEWAS' },
    { key: 'marginIsNegative', label: 'Negative margin', type: 'TEXT' },
    { key: 'marginPercent', label: 'Margin % of price', type: 'PERCENT' },
  ],
  EGG_BREAKAGE: [
    { key: 'branch', label: 'Branch', type: 'TEXT' },
    { key: 'stage', label: 'Stage', type: 'TEXT' },
    { key: 'reasonCode', label: 'Reason', type: 'TEXT' },
    { key: 'reason', label: 'Description', type: 'TEXT' },
    { key: 'eggs', label: 'Eggs', type: 'INTEGER' },
    { key: 'crates', label: 'Crates', type: 'QUANTITY' },
    { key: 'valueAtCostPesewas', label: 'Value at cost', type: 'PESEWAS' },
  ],
  EGG_STOCK_VALUATION: [
    { key: 'branch', label: 'Branch', type: 'TEXT' },
    { key: 'location', label: 'Location', type: 'TEXT' },
    { key: 'product', label: 'Product', type: 'TEXT' },
    { key: 'crates', label: 'Whole crates', type: 'INTEGER' },
    { key: 'looseEggs', label: 'Loose eggs', type: 'INTEGER' },
    { key: 'eggs', label: 'Eggs', type: 'INTEGER' },
    { key: 'valueAtCostPesewas', label: 'Value at cost', type: 'PESEWAS' },
  ],
};

const money = (pesewas: bigint): number => Money.ofPesewas(pesewas).toJsonInteger();
const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

// SALES_SUMMARY.

/** A completed order: its Africa/Accra business date, channel and gross total. */
export interface CompletedOrder {
  readonly orderId: string;
  readonly date: string;
  readonly channel: string;
  readonly grossPesewas: bigint;
}

/** A cleared payment taken for an order, with the name of its method (the method's own name, `MTN Mobile Money`). */
export interface OrderPayment {
  readonly orderId: string;
  readonly method: string;
  readonly amountPesewas: bigint;
}

/** What is left of an order's total that no cleared payment covers: sold on account, or not yet paid. */
export const ON_ACCOUNT = 'On account';

/**
 * Sales by day, channel and payment method (CR-018, FR-RPT-003, A-408). Each completed order's gross total is split
 * across the methods that paid for it: when its cleared payments cover the total, by `allocate` in proportion to what
 * each method paid (so change and an overpayment never inflate sales); otherwise each method at what it paid, and the
 * rest ON_ACCOUNT. So the rows always sum to the orders' gross totals exactly, as the dashboard's sales do. An order
 * counts once in each row it appears in; the total counts each order once.
 */
export function salesSummary(orders: readonly CompletedOrder[], payments: readonly OrderPayment[]): Tabular {
  const paidBy = new Map<string, Map<string, bigint>>();
  for (const payment of payments) {
    const methods = paidBy.get(payment.orderId) ?? new Map<string, bigint>();
    methods.set(payment.method, (methods.get(payment.method) ?? 0n) + payment.amountPesewas);
    paidBy.set(payment.orderId, methods);
  }
  const cells = new Map<string, { date: string; channel: string; method: string; orders: Set<string>; gross: bigint }>();
  const add = (order: CompletedOrder, method: string, gross: bigint): void => {
    const key = `${order.date}\u0000${order.channel}\u0000${method}`;
    const cell = cells.get(key) ?? { date: order.date, channel: order.channel, method, orders: new Set<string>(), gross: 0n };
    cell.orders.add(order.orderId);
    cell.gross += gross;
    cells.set(key, cell);
  };
  for (const order of orders) {
    const methods = [...(paidBy.get(order.orderId) ?? new Map<string, bigint>()).entries()].sort(([a], [b]) => byText(a, b));
    const paid = methods.reduce((sum, [, amount]) => sum + amount, 0n);
    if (methods.length > 0 && paid >= order.grossPesewas) {
      const parts = allocate(
        Money.ofPesewas(order.grossPesewas),
        methods.map(([, amount], index) => ({ key: BigInt(index), weight: amount })),
      );
      if (!parts.ok) throw new Error(`sales summary: order ${order.orderId} cannot be split: ${parts.error.code}`);
      methods.forEach(([method], index) => add(order, method, parts.value[index]!.pesewas));
    } else {
      for (const [method, amount] of methods) add(order, method, amount);
      add(order, ON_ACCOUNT, order.grossPesewas - paid);
    }
  }
  const rows = [...cells.values()]
    .sort((a, b) => byText(a.date, b.date) || byText(a.channel, b.channel) || byText(a.method, b.method))
    .map((cell) => ({ date: cell.date, channel: cell.channel, paymentMethod: cell.method, orders: cell.orders.size, grossPesewas: money(cell.gross) }));
  return {
    columns: COLUMNS.SALES_SUMMARY,
    rows,
    totals: { orders: new Set(orders.map((o) => o.orderId)).size, grossPesewas: money(orders.reduce((sum, o) => sum + o.grossPesewas, 0n)) },
  };
}

// SALES_BY_CASHIER.

/** A completed counter sale and the cashier who made it. */
export interface CashierSale {
  readonly cashierId: string | null;
  readonly grossPesewas: bigint;
}

/** Shown for a counter sale that names no cashier. */
export const NO_CASHIER = 'Not recorded';

/**
 * Counter sales by cashier (FR-RPT-003, A-408): each cashier's completed counter sales, how many sales they voided (the
 * daily exception report's own SALE_VOID items, as its void rate counts them), and their gross; one row per cashier
 * named by either, in name order.
 */
export function salesByCashier(sales: readonly CashierSale[], voidsBy: readonly string[], names: ReadonlyMap<string, string>): Tabular {
  const people = new Map<string, { sales: bigint; voids: bigint; gross: bigint }>();
  const of = (id: string) => people.get(id) ?? { sales: 0n, voids: 0n, gross: 0n };
  const NONE = '';
  for (const sale of sales) {
    const id = sale.cashierId ?? NONE;
    const p = of(id);
    people.set(id, { ...p, sales: p.sales + 1n, gross: p.gross + sale.grossPesewas });
  }
  for (const id of voidsBy) {
    const p = of(id);
    people.set(id, { ...p, voids: p.voids + 1n });
  }
  const named = (id: string) => (id === NONE ? NO_CASHIER : (names.get(id) ?? id));
  const rows = [...people.entries()]
    .sort(([a], [b]) => byText(named(a), named(b)) || byText(a, b))
    .map(([id, p]) => ({ cashier: named(id), sales: Number(p.sales), voids: Number(p.voids), grossPesewas: money(p.gross) }));
  return {
    columns: COLUMNS.SALES_BY_CASHIER,
    rows,
    totals: { sales: sales.length, voids: voidsBy.length, grossPesewas: money(sales.reduce((sum, s) => sum + s.grossPesewas, 0n)) },
  };
}

// PURCHASES.

export type PurchaseKind = 'GOODS_RECEIPT' | 'SUPPLIER_INVOICE' | 'SUPPLIER_CREDIT_NOTE';
const KIND_ORDER: Readonly<Record<PurchaseKind, bigint>> = { GOODS_RECEIPT: 0n, SUPPLIER_INVOICE: 1n, SUPPLIER_CREDIT_NOTE: 2n };

/** A posted purchase receipt at cost, or an approved supplier invoice or credit note at its net (cost) amount. */
export interface PurchaseDocument {
  readonly date: string;
  readonly kind: PurchaseKind;
  readonly reference: string;
  readonly supplier: string;
  readonly valuePesewas: bigint;
}

/**
 * Goods received and supplier invoices (CR-018, A-408): one row per document by date, receipts first, then by
 * reference. The totals keep the three apart, since a credit note is never a negative amount.
 */
export function purchases(documents: readonly PurchaseDocument[]): Tabular {
  const sum = (kind: PurchaseKind) => money(documents.filter((d) => d.kind === kind).reduce((total, d) => total + d.valuePesewas, 0n));
  const rows = [...documents]
    .sort((a, b) => byText(a.date, b.date) || Number(KIND_ORDER[a.kind] - KIND_ORDER[b.kind]) || byText(a.reference, b.reference))
    .map((d) => ({ date: d.date, kind: d.kind, reference: d.reference, supplier: d.supplier, valuePesewas: money(d.valuePesewas) }));
  return {
    columns: COLUMNS.PURCHASES,
    rows,
    totals: { receivedPesewas: sum('GOODS_RECEIPT'), invoicedPesewas: sum('SUPPLIER_INVOICE'), creditedPesewas: sum('SUPPLIER_CREDIT_NOTE') },
  };
}

// CUSTOMER_LIST.

export interface CustomerListEntry {
  readonly publicId: string;
  readonly name: string;
  readonly phone: string | null;
  readonly tier: string;
}

/** The live customers, by name then public id; no totals (the contract's example). */
export function customerList(customers: readonly CustomerListEntry[]): Tabular {
  const rows = [...customers]
    .sort((a, b) => byText(a.name, b.name) || byText(a.publicId, b.publicId))
    .map((c) => ({ publicId: c.publicId, name: c.name, phone: c.phone, tier: c.tier }));
  return { columns: COLUMNS.CUSTOMER_LIST, rows, totals: null };
}
