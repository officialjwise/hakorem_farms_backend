import type { Transaction } from '../../../platform/database/unit-of-work';
import type { Period } from '../domain/dashboard';
import type { ReportCode, ReportFormat } from '../domain/reports';

export const REPORT_STORE = Symbol('REPORT_STORE');
export const REPORT_SOURCE = Symbol('REPORT_SOURCE');

/** A row of `rpt.report_definition`. */
export interface DefinitionRecord {
  readonly code: ReportCode;
  readonly name: string;
  readonly category: 'OWNER' | 'OPERATIONAL' | 'FINANCIAL' | 'EXCEPTION';
  readonly permissionCode: string;
  readonly exportPermissionCode: string;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly isBulk: boolean;
  /** The formats it answers: every report SCREEN, PDF and XLSX, the statement and exception exports PDF and XLSX only. */
  readonly formats: readonly ReportFormat[];
}

/** A finished run, as `rpt.report_run` keeps it. */
export interface RunRecord {
  readonly id: string;
  readonly reportCode: ReportCode;
  readonly branchId: string | null;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly format: ReportFormat;
  readonly status: 'READY' | 'FAILED';
  readonly failureCode: string | null;
  readonly rowCount: number;
  readonly isBulk: boolean;
  readonly fileId: string | null;
  readonly durationMs: number;
  readonly dataAsOf: Date;
  readonly requestedAt: Date;
  readonly actorId: string;
  /** The schedule whose occurrence asked for this export (FR-RPT-006), or null. */
  readonly scheduleId?: string | null;
}

/** An export asked for and not yet made (`rpt.report_export_request`). */
export interface ExportRequestRecord {
  readonly id: string;
  readonly reportCode: ReportCode;
  readonly branchId: string | null;
  /** The branches the asker read when they asked: the export covers these and no others. */
  readonly branchIds: readonly string[];
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly format: 'PDF' | 'XLSX';
  readonly countedRows: number;
  readonly isBulk: boolean;
  readonly status: 'QUEUED' | 'RUNNING';
  readonly dataAsOf: Date;
  readonly requestedAt: Date;
  readonly requestedBy: string;
  /** The schedule whose occurrence asked for it on the recipient's behalf (FR-RPT-006), or null. */
  readonly scheduleId?: string | null;
}

/** A line of the asker's run list: a finished run or a queued export, newest first by id. */
export type RunListEntry = { readonly kind: 'RUN'; readonly run: RunRecord } | { readonly kind: 'REQUEST'; readonly request: ExportRequestRecord };

/** A narrower run list: one report, runs asked for at or after a time. */
export interface RunFilter {
  readonly reportCode: string | null;
  readonly from: Date | null;
}

/** RPT's own tables for the reports, on the application's connection. */
export interface ReportStore {
  definitions(tx: Transaction): Promise<DefinitionRecord[]>;
  insertRun(tx: Transaction, run: RunRecord): Promise<void>;
  run(tx: Transaction, id: string): Promise<RunRecord | null>;
  insertRequest(tx: Transaction, request: ExportRequestRecord): Promise<void>;
  request(tx: Transaction, id: string): Promise<ExportRequestRecord | null>;
  /** The asker's runs and queued exports, newest first, after the given id. */
  runsOf(tx: Transaction, actorId: string, filter: RunFilter, beforeId: string | null, limit: number): Promise<RunListEntry[]>;
  /**
   * Up to `limit` queued exports, oldest first, marked RUNNING as of `now`, and any RUNNING since before `staleBefore`
   * (a worker that stopped mid-export), skipping those another worker holds.
   */
  takeRequests(tx: Transaction, limit: number, now: Date, staleBefore: Date): Promise<ExportRequestRecord[]>;
  deleteRequest(tx: Transaction, id: string): Promise<void>;
}

/** A completed order as `ord.pub_completed_sale` publishes it. */
export interface CompletedOrderRow {
  readonly orderId: string;
  readonly date: string;
  readonly channel: string;
  readonly grossPesewas: bigint;
  readonly salespersonId: string | null;
}

export interface OrderPaymentRow {
  readonly orderId: string;
  readonly paymentMethodId: string;
  readonly amountPesewas: bigint;
}

export interface GoodsReceiptRow {
  readonly goodsReceiptId: string;
  readonly date: string;
  readonly receiptNo: string | null;
  readonly deliveryNoteRef: string | null;
  readonly supplierId: string | null;
  readonly valuePesewas: bigint;
}

export interface SupplierInvoiceRow {
  readonly date: string;
  readonly kind: 'INVOICE' | 'CREDIT_NOTE';
  readonly supplierInvoiceNo: string;
  readonly supplierId: string;
  readonly netPesewas: bigint;
}

export interface CustomerListRow {
  readonly publicId: string;
  readonly name: string;
  readonly phone: string | null;
  readonly tierCode: string;
}

/**
 * The figures a report reads, on the reporting connection (`hk_report`, ADR-0023): published views and RPT's own
 * projections only, under a statement timeout, never a module's own table.
 */
export interface ReportSource {
  completedOrders(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<CompletedOrderRow[]>;
  /** The cleared payments of the orders completed in the period at the branches. */
  orderPayments(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<OrderPaymentRow[]>;
  /** Who voided a sale on each SALE_VOID item of the daily exception report in the period, one entry per void. */
  voiders(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<string[]>;
  goodsReceipts(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<GoodsReceiptRow[]>;
  supplierInvoices(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<SupplierInvoiceRow[]>;
  customers(tx: Transaction): Promise<CustomerListRow[]>;
  /** Every balance line of every pool the branches' stock shares, the pools and their stock units (A-411). */
  stock(tx: Transaction, branchIds: readonly string[]): Promise<StockFigures>;
  /** Each physical location's head-days of live stock, deaths and their value over the period (A-413). */
  penMortality(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<PenMortalityRow[]>;
  /** The deliveries falling due in the period at the branches, with when each fell due (A-415). */
  deliveries(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<DeliveryRow[]>;
  /** What the feed conversion report reads over the period at the branches (A-414). */
  feed(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<FeedFigures>;
  /**
   * Each live account's figures over a range at the branches, as FIN's statements read them (ADR-0058, ADR-0109): before
   * the range and within it, a LOCKED or CLOSED period from its balances, the rest from the journal lines, with what
   * year close entries posted within the range; from the published ledger views.
   */
  statementAccounts(tx: Transaction, range: Period, branchIds: readonly string[]): Promise<StatementAccountRow[]>;
  /** Every levy, in the order a return is filed. */
  taxLevies(tx: Transaction): Promise<TaxLevyRow[]>;
  /**
   * Each levy's lines over the period at the branches on the accounts that break down by levy (output payable, a
   * liability; input recoverable, an asset), from the entries the postings made (AUTO and their REVERSALs).
   */
  taxLedger(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<TaxLedgerRow[]>;
  /** Each levy row of the issued sales documents' lines dated in the period at the branches. */
  taxedLines(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<TaxedLineRow[]>;
  /** Every product counted in eggs (its base unit `EGG`), with its live crate conversion or null (CR-060, A-424). */
  eggUnits(tx: Transaction): Promise<EggUnitRow[]>;
  /**
   * The egg lines of the orders completed in the period at the branches (A-424, A-425): each in eggs by the product's
   * live factor, its own invoice or receipt line's net and tax, and its cost of sales as CST reads it.
   */
  eggSaleLines(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<EggSaleRow[]>;
  /** Eggs written off from stock in the period at the branches by stage and reason, and eggs posted receipts rejected (A-426). */
  eggLosses(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<EggLossRow[]>;
}

/** A product counted in eggs and how many eggs its crate holds, as its exact conversion; null without a crate. */
export interface EggUnitRow {
  readonly productId: string;
  readonly crate: { readonly numerator: bigint; readonly denominator: bigint } | null;
}

/** A completed order's egg line. */
export interface EggSaleRow {
  readonly lineId: string;
  readonly branchId: string;
  readonly channel: string;
  readonly productId: string;
  readonly soldUom: string;
  readonly soldQty: string;
  readonly eggs: string;
  readonly netPesewas: bigint;
  readonly taxPesewas: bigint;
  readonly costPesewas: bigint;
}

/** Eggs lost at a branch at one stage for one reason, of one product. */
export interface EggLossRow {
  readonly branchId: string;
  readonly productId: string;
  readonly stage: 'ON_RECEIPT' | 'IN_STORE' | 'AT_PICKING' | 'AT_THE_DOOR';
  readonly reasonCode: string;
  readonly reason: string;
  readonly eggs: string;
  /** At cost; null for eggs a receipt rejected (never stocked). */
  readonly valuePesewas: bigint | null;
}


export interface StatementAccountRow {
  readonly accountId: string;
  readonly code: string;
  readonly name: string;
  readonly type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'COST_OF_SALES' | 'EXPENSE';
  readonly cashFlowCategory: 'OPERATING' | 'INVESTING' | 'FINANCING' | null;
  readonly openingDebit: bigint;
  readonly openingCredit: bigint;
  readonly debit: bigint;
  readonly credit: bigint;
  readonly closingEntryDebit: bigint;
  readonly closingEntryCredit: bigint;
}

export interface TaxLevyRow {
  readonly levyId: string;
  readonly code: string;
  readonly name: string;
  readonly active: boolean;
}

export interface TaxLedgerRow {
  readonly levyId: string | null;
  readonly outputCredit: bigint;
  readonly outputDebit: bigint;
  readonly inputDebit: bigint;
  readonly inputCredit: bigint;
}

export interface TaxedLineRow {
  readonly lineId: string;
  readonly levyId: string;
  readonly direction: 'SALE' | 'CREDIT';
  readonly treatment: 'STANDARD' | 'ZERO_RATED' | 'EXEMPT' | 'OUT_OF_SCOPE';
  readonly ratePercent: string;
  readonly basePesewas: bigint;
}

/** What the stock reports read: the balance lines of every pool they touch, the pools, and the pools' stock units. */
export interface StockFigures {
  readonly balances: ReadonlyArray<{ readonly productId: string; readonly stockUnitId: string | null; readonly locationId: string; readonly branchId: string; readonly onHandQty: string }>;
  readonly pools: ReadonlyArray<{ readonly productId: string; readonly stockUnitId: string | null; readonly branchId: string; readonly qty: string; readonly valuePesewas: bigint }>;
  readonly units: ReadonlyArray<{
    readonly stockUnitId: string;
    readonly tracking: 'SERIAL' | 'LOT';
    readonly branchId: string;
    readonly identifier: string;
    readonly producedOn: string | null;
    readonly expiresOn: string | null;
    readonly firstMovementOn: string | null;
  }>;
}

/** A pen's head-days, deaths and their value over a period, from inventory's movements of live stock. */
export interface PenMortalityRow {
  readonly locationId: string;
  readonly headDays: string;
  readonly deaths: string;
  readonly lossPesewas: bigint;
}

/** A delivery due in a period, as DEL publishes it, its due time worked out in Africa/Accra. */
export interface DeliveryRow {
  readonly driverId: string | null;
  readonly status: 'SCHEDULED' | 'ASSIGNED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'FAILED' | 'RETURNED' | 'CANCELLED';
  readonly deliveredAt: Date | null;
  readonly dueAt: Date;
}

/** What the feed conversion report reads of LIV's and INV's published records over a period. */
export interface FeedFigures {
  readonly batches: ReadonlyArray<{ readonly batchNo: string; readonly stockUnitId: string; readonly locationId: string | null }>;
  readonly animals: ReadonlyArray<{ readonly stockUnitId: string; readonly tagNo: string; readonly speciesId: string }>;
  /** Where each flock and animal stood, and how much of it, at the start and at the end of the period. */
  readonly atStart: ReadonlyArray<{ readonly stockUnitId: string; readonly locationId: string; readonly qty: string }>;
  readonly atEnd: ReadonlyArray<{ readonly stockUnitId: string; readonly locationId: string; readonly qty: string }>;
  readonly weighings: ReadonlyArray<{ readonly stockUnitId: string; readonly weightKg: string; readonly measuredAt: Date }>;
  /** Every head-day share of every posted feed issue in the period at the branches. */
  readonly feed: ReadonlyArray<{ readonly consumptionId: string; readonly locationId: string; readonly qty: string; readonly stockUnitId: string; readonly headDays: bigint }>;
}
