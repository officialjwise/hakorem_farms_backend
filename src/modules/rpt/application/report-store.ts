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
}
