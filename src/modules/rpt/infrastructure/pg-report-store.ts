import type { Transaction } from '../../../platform/database/unit-of-work';
import type { Period } from '../domain/dashboard';
import type { ReportCode, ReportFormat } from '../domain/reports';
import type {
  CompletedOrderRow,
  CustomerListRow,
  DefinitionRecord,
  ExportRequestRecord,
  GoodsReceiptRow,
  OrderPaymentRow,
  ReportSource,
  ReportStore,
  RunListEntry,
  RunFilter,
  RunRecord,
  SupplierInvoiceRow,
} from '../application/report-store';

interface RunRow {
  id: string;
  report_code: ReportCode;
  branch_id: string | null;
  parameters: Record<string, unknown>;
  format: ReportFormat;
  status: 'READY' | 'FAILED';
  failure_code: string | null;
  row_count: number;
  is_bulk: boolean;
  file_id: string | null;
  duration_ms: number;
  data_as_of: Date;
  requested_at: Date;
  actor_id: string;
}

interface RequestRow {
  id: string;
  report_code: ReportCode;
  branch_id: string | null;
  branch_ids: string[];
  parameters: Record<string, unknown>;
  format: 'PDF' | 'XLSX';
  counted_rows: number;
  is_bulk: boolean;
  status: 'QUEUED' | 'RUNNING';
  data_as_of: Date;
  requested_at: Date;
  requested_by: string;
}

const RUN_COLUMNS = 'id, report_code, branch_id, parameters, format, status, failure_code, row_count, is_bulk, file_id, duration_ms, data_as_of, requested_at, actor_id';
const REQUEST_COLUMNS = 'id, report_code, branch_id, branch_ids, parameters, format, counted_rows, is_bulk, status, data_as_of, requested_at, requested_by';

const runOf = (r: RunRow): RunRecord => ({
  id: r.id,
  reportCode: r.report_code,
  branchId: r.branch_id,
  parameters: r.parameters,
  format: r.format,
  status: r.status,
  failureCode: r.failure_code,
  rowCount: r.row_count,
  isBulk: r.is_bulk,
  fileId: r.file_id,
  durationMs: r.duration_ms,
  dataAsOf: r.data_as_of,
  requestedAt: r.requested_at,
  actorId: r.actor_id,
});

const requestOf = (r: RequestRow): ExportRequestRecord => ({
  id: r.id,
  reportCode: r.report_code,
  branchId: r.branch_id,
  branchIds: r.branch_ids,
  parameters: r.parameters,
  format: r.format,
  countedRows: r.counted_rows,
  isBulk: r.is_bulk,
  status: r.status,
  dataAsOf: r.data_as_of,
  requestedAt: r.requested_at,
  requestedBy: r.requested_by,
});

/** RPT's report tables (migration 0381), on the application's or the worker's connection. */
export class PgReportStore implements ReportStore {
  async definitions(tx: Transaction): Promise<DefinitionRecord[]> {
    const { rows } = await tx.query<{ code: ReportCode; name: string; category: DefinitionRecord['category']; permission_code: string; export_permission_code: string; parameters: Record<string, unknown>; is_bulk: boolean }>(
      'SELECT code, name, category, permission_code, export_permission_code, parameters, is_bulk FROM rpt.report_definition ORDER BY code',
    );
    return rows.map((r) => ({ code: r.code, name: r.name, category: r.category, permissionCode: r.permission_code, exportPermissionCode: r.export_permission_code, parameters: r.parameters, isBulk: r.is_bulk }));
  }

  async insertRun(tx: Transaction, run: RunRecord): Promise<void> {
    await tx.query(
      `INSERT INTO rpt.report_run (id, report_code, branch_id, parameters, format, status, failure_code, row_count, is_bulk, file_id, duration_ms, data_as_of, requested_at, actor_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [run.id, run.reportCode, run.branchId, JSON.stringify(run.parameters), run.format, run.status, run.failureCode, run.rowCount, run.isBulk, run.fileId, run.durationMs, run.dataAsOf, run.requestedAt, run.actorId],
    );
  }

  async run(tx: Transaction, id: string): Promise<RunRecord | null> {
    const { rows } = await tx.query<RunRow>(`SELECT ${RUN_COLUMNS} FROM rpt.report_run WHERE id = $1`, [id]);
    return rows[0] === undefined ? null : runOf(rows[0]);
  }

  async insertRequest(tx: Transaction, r: ExportRequestRecord): Promise<void> {
    await tx.query(
      `INSERT INTO rpt.report_export_request (id, report_code, branch_id, branch_ids, parameters, format, counted_rows, is_bulk, status, taken_at, data_as_of, requested_at, requested_by)
       VALUES ($1, $2, $3, $4::uuid[], $5, $6, $7, $8, 'QUEUED', NULL, $9, $10, $11)`,
      [r.id, r.reportCode, r.branchId, r.branchIds, JSON.stringify(r.parameters), r.format, r.countedRows, r.isBulk, r.dataAsOf, r.requestedAt, r.requestedBy],
    );
  }

  async request(tx: Transaction, id: string): Promise<ExportRequestRecord | null> {
    const { rows } = await tx.query<RequestRow>(`SELECT ${REQUEST_COLUMNS} FROM rpt.report_export_request WHERE id = $1`, [id]);
    return rows[0] === undefined ? null : requestOf(rows[0]);
  }

  async runsOf(tx: Transaction, actorId: string, filter: RunFilter, beforeId: string | null, limit: number): Promise<RunListEntry[]> {
    const where = (who: string) => `${who} = $1 AND ($2::uuid IS NULL OR id < $2) AND ($4::text IS NULL OR report_code = $4) AND ($5::timestamptz IS NULL OR requested_at >= $5)`;
    const values = [actorId, beforeId, limit, filter.reportCode, filter.from];
    const runs = await tx.query<RunRow>(`SELECT ${RUN_COLUMNS} FROM rpt.report_run WHERE ${where('actor_id')} ORDER BY id DESC LIMIT $3`, values);
    const requests = await tx.query<RequestRow>(`SELECT ${REQUEST_COLUMNS} FROM rpt.report_export_request WHERE ${where('requested_by')} ORDER BY id DESC LIMIT $3`, values);
    const entries: RunListEntry[] = [...runs.rows.map((r) => ({ kind: 'RUN' as const, run: runOf(r) })), ...requests.rows.map((r) => ({ kind: 'REQUEST' as const, request: requestOf(r) }))];
    const idOf = (e: RunListEntry) => (e.kind === 'RUN' ? e.run.id : e.request.id);
    return entries.sort((a, b) => (idOf(a) < idOf(b) ? 1 : -1)).slice(0, limit);
  }

  async takeRequests(tx: Transaction, limit: number, now: Date, staleBefore: Date): Promise<ExportRequestRecord[]> {
    const { rows } = await tx.query<RequestRow>(
      `UPDATE rpt.report_export_request SET status = 'RUNNING', taken_at = $2
        WHERE id IN (SELECT id FROM rpt.report_export_request
                      WHERE status = 'QUEUED' OR (status = 'RUNNING' AND taken_at < $3)
                      ORDER BY requested_at, id LIMIT $1 FOR UPDATE SKIP LOCKED)
       RETURNING ${REQUEST_COLUMNS}`,
      [limit, now, staleBefore],
    );
    return rows.map(requestOf).sort((a, b) => a.requestedAt.getTime() - b.requestedAt.getTime() || (a.id < b.id ? -1 : 1));
  }

  async deleteRequest(tx: Transaction, id: string): Promise<void> {
    await tx.query('DELETE FROM rpt.report_export_request WHERE id = $1', [id]);
  }
}

/** Completed between the first instant of business date `$from` and the end of `$to`, in Africa/Accra. */
const completedWithin = (from: number, to: number, column: string): string =>
  `${column} >= ($${from}::date::timestamp AT TIME ZONE 'Africa/Accra') AND ${column} < (($${to}::date + 1)::timestamp AT TIME ZONE 'Africa/Accra')`;

/**
 * The figures the reports read, on the reporting connection (`hk_report`): published views (`ord.pub_completed_sale`,
 * `ord.pub_sale_order`, `pay.pub_order_payment`, `inv.pub_goods_receipt` and `inv.pub_goods_receipt_ref`,
 * `pur.pub_supplier_invoice`, `mdm.pub_customer_list`) and RPT's own `rpt.exception_item`; never a module's table.
 */
export class PgReportSource implements ReportSource {
  async completedOrders(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<CompletedOrderRow[]> {
    const { rows } = await tx.query<{ order_id: string; day: string; channel: string; gross: string; salesperson_id: string | null }>(
      `SELECT s.order_id, to_char(s.business_date, 'YYYY-MM-DD') AS day, s.channel, s.gross_pesewas::text AS gross, o.salesperson_id
         FROM ord.pub_completed_sale s
         JOIN ord.pub_sale_order o ON o.order_id = s.order_id
        WHERE s.branch_id = ANY($1::uuid[]) AND ${completedWithin(2, 3, 's.completed_at')}
        ORDER BY s.completed_at, s.order_id`,
      [branchIds, period.from, period.to],
    );
    return rows.map((r) => ({ orderId: r.order_id, date: r.day, channel: r.channel, grossPesewas: BigInt(r.gross), salespersonId: r.salesperson_id }));
  }

  async orderPayments(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<OrderPaymentRow[]> {
    const { rows } = await tx.query<{ order_id: string; payment_method_id: string; amount: string }>(
      `SELECT p.order_id, p.payment_method_id, p.amount_pesewas::text AS amount
         FROM pay.pub_order_payment p
         JOIN ord.pub_completed_sale s ON s.order_id = p.order_id
        WHERE s.branch_id = ANY($1::uuid[]) AND ${completedWithin(2, 3, 's.completed_at')}
        ORDER BY p.order_id, p.payment_id`,
      [branchIds, period.from, period.to],
    );
    return rows.map((r) => ({ orderId: r.order_id, paymentMethodId: r.payment_method_id, amountPesewas: BigInt(r.amount) }));
  }

  async voiders(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<string[]> {
    const { rows } = await tx.query<{ actor_ref: string }>(
      `SELECT i.actor_ref FROM rpt.exception_item i
        WHERE i.kind = 'SALE_VOID' AND i.source_kind = 'VOIDED' AND i.actor_ref IS NOT NULL
          AND i.branch_id = ANY($1::uuid[]) AND i.exception_date BETWEEN $2::date AND $3::date
        ORDER BY i.raised_at, i.id`,
      [branchIds, period.from, period.to],
    );
    return rows.map((r) => r.actor_ref);
  }

  async goodsReceipts(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<GoodsReceiptRow[]> {
    const { rows } = await tx.query<{ id: string; day: string; receipt_no: string | null; delivery_note_ref: string | null; supplier_id: string | null; value: string }>(
      `SELECT g.goods_receipt_id AS id, to_char(g.received_at AT TIME ZONE 'Africa/Accra', 'YYYY-MM-DD') AS day, r.receipt_no, r.delivery_note_ref, g.supplier_id,
              g.value_pesewas::text AS value
         FROM inv.pub_goods_receipt g
         JOIN inv.pub_goods_receipt_ref r ON r.goods_receipt_id = g.goods_receipt_id
        WHERE g.branch_id = ANY($1::uuid[]) AND g.kind = 'PURCHASE' AND g.status = 'POSTED' AND ${completedWithin(2, 3, 'g.received_at')}
        ORDER BY g.received_at, g.goods_receipt_id`,
      [branchIds, period.from, period.to],
    );
    return rows.map((r) => ({ goodsReceiptId: r.id, date: r.day, receiptNo: r.receipt_no, deliveryNoteRef: r.delivery_note_ref, supplierId: r.supplier_id, valuePesewas: BigInt(r.value) }));
  }

  async supplierInvoices(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<SupplierInvoiceRow[]> {
    const { rows } = await tx.query<{ day: string; kind: 'INVOICE' | 'CREDIT_NOTE'; supplier_invoice_no: string; supplier_id: string; net: string }>(
      `SELECT to_char(i.invoice_date, 'YYYY-MM-DD') AS day, i.kind, i.supplier_invoice_no, i.supplier_id, i.net_pesewas::text AS net
         FROM pur.pub_supplier_invoice i
        WHERE i.branch_id = ANY($1::uuid[]) AND i.status IN ('APPROVED', 'PAID') AND i.invoice_date BETWEEN $2::date AND $3::date
        ORDER BY i.invoice_date, i.supplier_invoice_id`,
      [branchIds, period.from, period.to],
    );
    return rows.map((r) => ({ date: r.day, kind: r.kind, supplierInvoiceNo: r.supplier_invoice_no, supplierId: r.supplier_id, netPesewas: BigInt(r.net) }));
  }

  async customers(tx: Transaction): Promise<CustomerListRow[]> {
    const { rows } = await tx.query<{ public_id: string; name: string; phone_e164: string | null; tier_code: string }>(
      'SELECT c.public_id, c.name, c.phone_e164, c.tier_code FROM mdm.pub_customer_list c ORDER BY c.name, c.public_id',
    );
    return rows.map((r) => ({ publicId: r.public_id, name: r.name, phone: r.phone_e164, tierCode: r.tier_code }));
  }
}
