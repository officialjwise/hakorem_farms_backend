import type { Transaction } from '../../../platform/database/unit-of-work';
import type { Period } from '../domain/dashboard';
import type { ReportCode, ReportFormat } from '../domain/reports';
import { CRATE_UNIT, EGG_UNIT } from '../domain/eggs';
import type {
  EggLossRow,
  EggSaleRow,
  EggUnitRow,
  CompletedOrderRow,
  CustomerListRow,
  DefinitionRecord,
  DeliveryRow,
  ExportRequestRecord,
  FeedFigures,
  GoodsReceiptRow,
  OrderPaymentRow,
  PenMortalityRow,
  ReportSource,
  ReportStore,
  RunListEntry,
  RunFilter,
  RunRecord,
  StatementAccountRow,
  StockFigures,
  SupplierInvoiceRow,
  TaxedLineRow,
  TaxLedgerRow,
  TaxLevyRow,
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
  schedule_id: string | null;
}

const RUN_COLUMNS = 'id, report_code, branch_id, parameters, format, status, failure_code, row_count, is_bulk, file_id, duration_ms, data_as_of, requested_at, actor_id';
const REQUEST_COLUMNS = 'id, report_code, branch_id, branch_ids, parameters, format, counted_rows, is_bulk, status, data_as_of, requested_at, requested_by, schedule_id';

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
  scheduleId: r.schedule_id,
});

/** RPT's report tables (migration 0381), on the application's or the worker's connection. */
export class PgReportStore implements ReportStore {
  async definitions(tx: Transaction): Promise<DefinitionRecord[]> {
    const { rows } = await tx.query<{ code: ReportCode; name: string; category: DefinitionRecord['category']; permission_code: string; export_permission_code: string; parameters: Record<string, unknown>; is_bulk: boolean; formats: ReportFormat[] }>(
      'SELECT code, name, category, permission_code, export_permission_code, parameters, is_bulk, formats FROM rpt.report_definition ORDER BY code',
    );
    return rows.map((r) => ({
      code: r.code,
      name: r.name,
      category: r.category,
      permissionCode: r.permission_code,
      exportPermissionCode: r.export_permission_code,
      parameters: r.parameters,
      isBulk: r.is_bulk,
      formats: r.formats,
    }));
  }

  async insertRun(tx: Transaction, run: RunRecord): Promise<void> {
    await tx.query(
      `INSERT INTO rpt.report_run (id, report_code, branch_id, parameters, format, status, failure_code, row_count, is_bulk, file_id, duration_ms, data_as_of, requested_at, actor_id, schedule_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
      [run.id, run.reportCode, run.branchId, JSON.stringify(run.parameters), run.format, run.status, run.failureCode, run.rowCount, run.isBulk, run.fileId, run.durationMs, run.dataAsOf, run.requestedAt, run.actorId, run.scheduleId ?? null],
    );
  }

  async run(tx: Transaction, id: string): Promise<RunRecord | null> {
    const { rows } = await tx.query<RunRow>(`SELECT ${RUN_COLUMNS} FROM rpt.report_run WHERE id = $1`, [id]);
    return rows[0] === undefined ? null : runOf(rows[0]);
  }

  async insertRequest(tx: Transaction, r: ExportRequestRecord): Promise<void> {
    await tx.query(
      `INSERT INTO rpt.report_export_request (id, report_code, branch_id, branch_ids, parameters, format, counted_rows, is_bulk, status, taken_at, data_as_of, requested_at, requested_by, schedule_id)
       VALUES ($1, $2, $3, $4::uuid[], $5, $6, $7, $8, 'QUEUED', NULL, $9, $10, $11, $12)`,
      [r.id, r.reportCode, r.branchId, r.branchIds, JSON.stringify(r.parameters), r.format, r.countedRows, r.isBulk, r.dataAsOf, r.requestedAt, r.requestedBy, r.scheduleId ?? null],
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

  async stock(tx: Transaction, branchIds: readonly string[]): Promise<StockFigures> {
    // Every line of every pool the branches' lines share, wherever it stands, so each pool's value is shared out whole.
    const { rows: balances } = await tx.query<{ product_id: string; stock_unit_id: string | null; location_id: string; branch_id: string; on_hand_qty: string }>(
      `SELECT b.product_id, b.stock_unit_id, b.location_id, b.branch_id, b.on_hand_qty::text AS on_hand_qty
         FROM inv.pub_stock_on_hand b
        WHERE b.product_id IN (SELECT s.product_id FROM inv.pub_stock_on_hand s WHERE s.branch_id = ANY($1::uuid[]))
        ORDER BY b.location_id, b.product_id, b.stock_unit_id NULLS FIRST`,
      [branchIds],
    );
    const productIds = [...new Set(balances.map((b) => b.product_id))];
    const unitIds = [...new Set(balances.flatMap((b) => (b.stock_unit_id === null ? [] : [b.stock_unit_id])))];
    const { rows: pools } = await tx.query<{ product_id: string; stock_unit_id: string | null; branch_id: string; qty: string; value: string }>(
      'SELECT v.product_id, v.stock_unit_id, v.branch_id, v.qty::text AS qty, v.value_pesewas::text AS value FROM inv.pub_stock_value v WHERE v.product_id = ANY($1::uuid[])',
      [productIds],
    );
    const { rows: units } = await tx.query<{ stock_unit_id: string; tracking: 'SERIAL' | 'LOT'; branch_id: string; identifier: string; produced_on: string | null; expires_on: string | null; first_on: string | null }>(
      `SELECT u.stock_unit_id, u.tracking, u.branch_id, u.identifier, to_char(u.produced_on, 'YYYY-MM-DD') AS produced_on,
              to_char(u.expires_on, 'YYYY-MM-DD') AS expires_on, to_char(u.first_movement_at AT TIME ZONE 'Africa/Accra', 'YYYY-MM-DD') AS first_on
         FROM inv.pub_stock_unit u WHERE u.stock_unit_id = ANY($1::uuid[])`,
      [unitIds],
    );
    return {
      balances: balances.map((b) => ({ productId: b.product_id, stockUnitId: b.stock_unit_id, locationId: b.location_id, branchId: b.branch_id, onHandQty: b.on_hand_qty })),
      pools: pools.map((p) => ({ productId: p.product_id, stockUnitId: p.stock_unit_id, branchId: p.branch_id, qty: p.qty, valuePesewas: BigInt(p.value) })),
      units: units.map((u) => ({ stockUnitId: u.stock_unit_id, tracking: u.tracking, branchId: u.branch_id, identifier: u.identifier, producedOn: u.produced_on, expiresOn: u.expires_on, firstMovementOn: u.first_on })),
    };
  }

  async penMortality(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<PenMortalityRow[]> {
    // Each leg of a live animal's movement counts toward every day of the period that starts after the day it
    // happened on; a death is the leg out of the pen, a reversed death the leg back in.
    const { rows } = await tx.query<{ location_id: string; head_days: string; deaths: string; loss: string }>(
      `WITH legs AS (
         SELECT m.to_location_id AS location_id, m.qty_base AS qty, COALESCE(m.value_pesewas, 0) AS value, m.movement_type, m.occurred_at
           FROM inv.pub_movement m JOIN mdm.pub_product p ON p.product_id = m.product_id
          WHERE p.species_id IS NOT NULL AND m.to_location_id IS NOT NULL
         UNION ALL
         SELECT m.from_location_id, -m.qty_base, -COALESCE(m.value_pesewas, 0), m.movement_type, m.occurred_at
           FROM inv.pub_movement m JOIN mdm.pub_product p ON p.product_id = m.product_id
          WHERE p.species_id IS NOT NULL AND m.from_location_id IS NOT NULL),
       dated AS (SELECT l.location_id, l.qty, l.value, l.movement_type, (l.occurred_at AT TIME ZONE 'Africa/Accra')::date AS day FROM legs l),
       pens AS (
         SELECT d.location_id,
                sum(d.qty * GREATEST(0, $3::date - GREATEST(d.day, $2::date - 1))) AS head_days,
                sum(CASE WHEN d.movement_type = 'MORTALITY' AND d.day BETWEEN $2::date AND $3::date THEN -d.qty ELSE 0 END) AS deaths,
                sum(CASE WHEN d.movement_type = 'MORTALITY' AND d.day BETWEEN $2::date AND $3::date THEN -d.value ELSE 0 END) AS loss
           FROM dated d
          WHERE d.day <= $3::date
          GROUP BY d.location_id)
       SELECT p.location_id, p.head_days::numeric(20,3)::text AS head_days, p.deaths::numeric(14,3)::text AS deaths, p.loss::text AS loss
         FROM pens p CROSS JOIN LATERAL mdm.location_stock_facts(p.location_id) f
        WHERE NOT f.is_virtual AND f.branch_id = ANY($1::uuid[]) AND (p.head_days <> 0 OR p.deaths <> 0)
        ORDER BY p.location_id`,
      [branchIds, period.from, period.to],
    );
    return rows.map((r) => ({ locationId: r.location_id, headDays: r.head_days, deaths: r.deaths, lossPesewas: BigInt(r.loss) }));
  }

  async deliveries(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<DeliveryRow[]> {
    // Due at the end of its slot, or, without one, at the end of the Africa/Accra day it was dispatched on.
    const { rows } = await tx.query<{ driver_id: string | null; status: DeliveryRow['status']; delivered_at: Date | null; due_at: Date }>(
      `SELECT d.driver_id, d.status, d.delivered_at,
              CASE WHEN d.slot_date IS NOT NULL THEN (d.slot_date + d.slot_ends_at) AT TIME ZONE 'Africa/Accra'
                   ELSE ((d.dispatched_at AT TIME ZONE 'Africa/Accra')::date + 1)::timestamp AT TIME ZONE 'Africa/Accra' END AS due_at
         FROM del.pub_delivery d
        WHERE d.branch_id = ANY($1::uuid[])
          AND COALESCE(d.slot_date, (d.dispatched_at AT TIME ZONE 'Africa/Accra')::date) BETWEEN $2::date AND $3::date
        ORDER BY d.delivery_id`,
      [branchIds, period.from, period.to],
    );
    return rows.map((r) => ({ driverId: r.driver_id, status: r.status, deliveredAt: r.delivered_at, dueAt: r.due_at }));
  }

  async feed(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<FeedFigures> {
    // The period's first and last instants, as LIV's growth read takes them (Africa/Accra keeps GMT all year).
    const start = new Date(`${period.from}T00:00:00.000Z`);
    const end = new Date(`${period.to}T23:59:59.999Z`);
    const { rows: batches } = await tx.query<{ batch_no: string; stock_unit_id: string; location_id: string | null }>(
      `SELECT b.batch_no, b.stock_unit_id, b.location_id FROM liv.pub_batch b
        WHERE b.branch_id = ANY($1::uuid[]) AND b.started_on <= $2::date AND (b.closed_at IS NULL OR b.closed_at >= $3) AND b.stock_unit_id IS NOT NULL
        ORDER BY b.batch_id`,
      [branchIds, period.to, start],
    );
    const { rows: animals } = await tx.query<{ stock_unit_id: string; tag_no: string; species_id: string }>(
      `SELECT a.stock_unit_id, a.tag_no, a.species_id FROM liv.pub_animal a
        WHERE a.branch_id = ANY($1::uuid[]) AND (a.status = 'ALIVE' OR a.status_changed_at >= $2) ORDER BY a.stock_unit_id`,
      [branchIds, start],
    );
    const unitIds = [...batches.map((b) => b.stock_unit_id), ...animals.map((a) => a.stock_unit_id)];
    const standing = async (at: Date) =>
      (
        await tx.query<{ stock_unit_id: string; location_id: string; qty: string }>(
          `WITH legs AS (
             SELECT m.stock_unit_id, m.to_location_id AS location_id, m.qty_base AS qty FROM inv.pub_movement m
              WHERE m.stock_unit_id = ANY($1::uuid[]) AND m.occurred_at <= $2 AND m.to_location_id IS NOT NULL
             UNION ALL
             SELECT m.stock_unit_id, m.from_location_id, -m.qty_base FROM inv.pub_movement m
              WHERE m.stock_unit_id = ANY($1::uuid[]) AND m.occurred_at <= $2 AND m.from_location_id IS NOT NULL)
           SELECT l.stock_unit_id, l.location_id, sum(l.qty)::text AS qty FROM legs l
            WHERE NOT (SELECT f.is_virtual FROM mdm.location_stock_facts(l.location_id) f)
            GROUP BY l.stock_unit_id, l.location_id HAVING sum(l.qty) > 0
            ORDER BY l.stock_unit_id, l.location_id`,
          [unitIds, at],
        )
      ).rows.map((r) => ({ stockUnitId: r.stock_unit_id, locationId: r.location_id, qty: r.qty }));
    const { rows: weighings } = await tx.query<{ stock_unit_id: string; weight_kg: string; measured_at: Date }>(
      `SELECT w.stock_unit_id, w.weight_kg::text AS weight_kg, w.measured_at FROM liv.pub_weighing w
        WHERE w.stock_unit_id = ANY($1::uuid[]) AND w.measured_at >= $2 AND w.measured_at <= $3 ORDER BY w.measured_at, w.weighing_id`,
      [unitIds, start, end],
    );
    const { rows: feed } = await tx.query<{ feed_consumption_id: string; location_id: string; qty: string; stock_unit_id: string; head_days: number }>(
      `SELECT f.feed_consumption_id, f.location_id, f.qty::text AS qty, f.stock_unit_id, f.head_days FROM liv.pub_feed_allocation f
        WHERE f.branch_id = ANY($1::uuid[]) AND f.consumed_on BETWEEN $2::date AND $3::date ORDER BY f.feed_consumption_id, f.stock_unit_id`,
      [branchIds, period.from, period.to],
    );
    return {
      batches: batches.map((b) => ({ batchNo: b.batch_no, stockUnitId: b.stock_unit_id, locationId: b.location_id })),
      animals: animals.map((a) => ({ stockUnitId: a.stock_unit_id, tagNo: a.tag_no, speciesId: a.species_id })),
      atStart: await standing(start),
      atEnd: await standing(end),
      weighings: weighings.map((w) => ({ stockUnitId: w.stock_unit_id, weightKg: w.weight_kg, measuredAt: w.measured_at })),
      feed: feed.map((f) => ({ consumptionId: f.feed_consumption_id, locationId: f.location_id, qty: f.qty, stockUnitId: f.stock_unit_id, headDays: BigInt(f.head_days) })),
    };
  }

  async statementAccounts(tx: Transaction, range: Period, branchIds: readonly string[]): Promise<StatementAccountRow[]> {
    // FIN's own statement read (PgStatementStore.accounts), over its published views and the branches read.
    const { rows } = await tx.query<{ id: string; code: string; name: string; type: StatementAccountRow['type']; cash_flow_category: StatementAccountRow['cashFlowCategory']; od: string; oc: string; d: string; c: string; cd: string; cc: string }>(
      `WITH covered AS (
         SELECT p.id, (p.end_date < $1::date) AS before_range
           FROM fin.pub_accounting_period p
          WHERE p.status IN ('LOCKED', 'CLOSED') AND (p.end_date < $1::date OR (p.start_date >= $1::date AND p.end_date <= $2::date))
       ),
       projected AS (
         SELECT b.account_id,
                sum(b.debit_total_pesewas) FILTER (WHERE c.before_range) AS od, sum(b.credit_total_pesewas) FILTER (WHERE c.before_range) AS oc,
                sum(b.debit_total_pesewas) FILTER (WHERE NOT c.before_range) AS d, sum(b.credit_total_pesewas) FILTER (WHERE NOT c.before_range) AS c,
                sum(b.debit_total_pesewas) FILTER (WHERE NOT c.before_range AND b.is_closing) AS cd,
                sum(b.credit_total_pesewas) FILTER (WHERE NOT c.before_range AND b.is_closing) AS cc
           FROM fin.pub_period_balance b JOIN covered c ON c.id = b.period_id
          WHERE b.branch_id = ANY($3::uuid[])
          GROUP BY b.account_id
       ),
       lined AS (
         SELECT l.account_id,
                sum(l.amount_pesewas) FILTER (WHERE l.side = 'D' AND l.posting_date < $1::date) AS od,
                sum(l.amount_pesewas) FILTER (WHERE l.side = 'C' AND l.posting_date < $1::date) AS oc,
                sum(l.amount_pesewas) FILTER (WHERE l.side = 'D' AND l.posting_date >= $1::date) AS d,
                sum(l.amount_pesewas) FILTER (WHERE l.side = 'C' AND l.posting_date >= $1::date) AS c,
                sum(l.amount_pesewas) FILTER (WHERE l.side = 'D' AND l.posting_date >= $1::date AND l.entry_kind = 'CLOSING') AS cd,
                sum(l.amount_pesewas) FILTER (WHERE l.side = 'C' AND l.posting_date >= $1::date AND l.entry_kind = 'CLOSING') AS cc
           FROM fin.pub_journal_line l
          WHERE l.posting_date <= $2::date AND l.branch_id = ANY($3::uuid[])
            AND NOT EXISTS (SELECT 1 FROM covered c WHERE c.id = l.period_id)
          GROUP BY l.account_id
       )
       SELECT a.id, a.code, a.name, a.type, a.cash_flow_category,
              (COALESCE(p.od, 0) + COALESCE(l.od, 0))::text AS od, (COALESCE(p.oc, 0) + COALESCE(l.oc, 0))::text AS oc,
              (COALESCE(p.d, 0) + COALESCE(l.d, 0))::text AS d, (COALESCE(p.c, 0) + COALESCE(l.c, 0))::text AS c,
              (COALESCE(p.cd, 0) + COALESCE(l.cd, 0))::text AS cd, (COALESCE(p.cc, 0) + COALESCE(l.cc, 0))::text AS cc
         FROM fin.pub_account a LEFT JOIN projected p ON p.account_id = a.id LEFT JOIN lined l ON l.account_id = a.id
        ORDER BY a.code`,
      [range.from, range.to, branchIds],
    );
    return rows.map((r) => ({
      accountId: r.id,
      code: r.code,
      name: r.name,
      type: r.type,
      cashFlowCategory: r.cash_flow_category,
      openingDebit: BigInt(r.od),
      openingCredit: BigInt(r.oc),
      debit: BigInt(r.d),
      credit: BigInt(r.c),
      closingEntryDebit: BigInt(r.cd),
      closingEntryCredit: BigInt(r.cc),
    }));
  }

  async taxLevies(tx: Transaction): Promise<TaxLevyRow[]> {
    const { rows } = await tx.query<{ id: string; code: string; name: string; is_active: boolean }>('SELECT id, code, name, is_active FROM mdm.pub_tax_levy ORDER BY sort_order, code');
    return rows.map((r) => ({ levyId: r.id, code: r.code, name: r.name, active: r.is_active }));
  }

  async taxLedger(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<TaxLedgerRow[]> {
    const { rows } = await tx.query<{ levy_id: string | null; oc: string; od: string; id: string; ic: string }>(
      `SELECT l.tax_levy_id AS levy_id,
              COALESCE(sum(l.amount_pesewas) FILTER (WHERE a.type = 'LIABILITY' AND l.side = 'C'), 0)::text AS oc,
              COALESCE(sum(l.amount_pesewas) FILTER (WHERE a.type = 'LIABILITY' AND l.side = 'D'), 0)::text AS od,
              COALESCE(sum(l.amount_pesewas) FILTER (WHERE a.type = 'ASSET' AND l.side = 'D'), 0)::text AS id,
              COALESCE(sum(l.amount_pesewas) FILTER (WHERE a.type = 'ASSET' AND l.side = 'C'), 0)::text AS ic
         FROM fin.pub_journal_line l
         JOIN fin.pub_account a ON a.id = l.account_id
        WHERE a.subledger_kind = 'TAX_LEVY' AND a.type IN ('LIABILITY', 'ASSET') AND l.entry_kind IN ('AUTO', 'REVERSAL')
          AND l.posting_date BETWEEN $1::date AND $2::date AND l.branch_id = ANY($3::uuid[])
        GROUP BY l.tax_levy_id
        ORDER BY l.tax_levy_id`,
      [period.from, period.to, branchIds],
    );
    return rows.map((r) => ({ levyId: r.levy_id, outputCredit: BigInt(r.oc), outputDebit: BigInt(r.od), inputDebit: BigInt(r.id), inputCredit: BigInt(r.ic) }));
  }

  async taxedLines(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<TaxedLineRow[]> {
    const { rows } = await tx.query<{ line_id: string; levy_id: string; kind: string; treatment: TaxedLineRow['treatment']; rate: string; base: string }>(
      `SELECT t.line_id, t.levy_id, t.kind, t.treatment, t.rate_percent::numeric(7,2)::text AS rate, t.base_pesewas::text AS base
         FROM bil.pub_document_line_tax t
        WHERE t.issue_date BETWEEN $1::date AND $2::date AND t.branch_id = ANY($3::uuid[])
        ORDER BY t.line_id, t.levy_id`,
      [period.from, period.to, branchIds],
    );
    return rows.map((r) => ({ lineId: r.line_id, levyId: r.levy_id, direction: r.kind === 'CREDIT_NOTE' ? 'CREDIT' : 'SALE', treatment: r.treatment, ratePercent: r.rate, basePesewas: BigInt(r.base) }));
  }

  async eggUnits(tx: Transaction): Promise<EggUnitRow[]> {
    const { rows } = await tx.query<{ product_id: string; numerator: string | null; denominator: string | null }>(
      `SELECT b.product_id, c.numerator::text AS numerator, c.denominator::text AS denominator
         FROM mdm.pub_product_unit b
         LEFT JOIN mdm.pub_product_unit c ON c.product_id = b.product_id AND c.uom = $2
        WHERE b.base_uom = $1 AND b.uom = $1
        ORDER BY b.product_id`,
      [EGG_UNIT, CRATE_UNIT],
    );
    return rows.map((r) => ({ productId: r.product_id, crate: r.numerator === null ? null : { numerator: BigInt(r.numerator), denominator: BigInt(r.denominator!) } }));
  }

  async eggSaleLines(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<EggSaleRow[]> {
    // A completed order's egg lines in eggs by the product's live factor; each line's net and tax from its own invoice or
    // receipt line; its cost of sales as CST's margin reads it (the issues of the line, a reversal taking back, a return
    // made by the time the order completed taking back, and any negative-stock cost settled on them).
    const { rows } = await tx.query<{ line_id: string; branch_id: string; channel: string; product_id: string; sold_uom: string; sold_qty: string; eggs: string; net: string; tax: string; cost: string }>(
      `WITH lines AS (
         SELECT l.line_id, l.order_id, l.branch_id, l.channel, l.product_id, l.sold_uom, l.sold_qty, l.completed_at,
                l.sold_qty * u.numerator / u.denominator AS eggs
           FROM ord.pub_completed_sale_line l
           JOIN mdm.pub_product_unit u ON u.product_id = l.product_id AND u.uom = l.sold_uom AND u.base_uom = $4
          WHERE l.branch_id = ANY ($1::uuid[]) AND l.business_date BETWEEN $2::date AND $3::date),
       billed AS (
         SELECT d.order_line_ref AS line_id, sum(d.net_pesewas) AS net, sum(x.tax) AS tax
           FROM bil.pub_document_line d
           JOIN lines l ON l.line_id = d.order_line_ref
           CROSS JOIN LATERAL (SELECT COALESCE(sum(t.amount_pesewas), 0) AS tax FROM bil.pub_document_line_tax t WHERE t.line_id = d.line_id) x
          WHERE d.kind IN ('INVOICE', 'RECEIPT')
          GROUP BY d.order_line_ref),
       costed AS (
         SELECT l.line_id,
                sum(CASE WHEN (COALESCE(r.movement_type, m.movement_type) = 'SALE_RETURN') <> (m.reverses_movement_id IS NOT NULL) THEN -m.value_pesewas ELSE m.value_pesewas END) AS cost
           FROM inv.pub_movement m
           LEFT JOIN inv.pub_movement r ON r.id = m.reverses_movement_id
           LEFT JOIN inv.pub_movement i ON i.id = COALESCE(m.returns_movement_id, r.returns_movement_id)
           JOIN lines l ON l.line_id = COALESCE(i.source_line_ref, r.source_line_ref, m.source_line_ref)
          WHERE COALESCE(r.movement_type, m.movement_type) IN ('SALE_ISSUE', 'SALE_ISSUE_OFFLINE', 'SALE_RETURN')
            AND m.product_id = l.product_id AND m.occurred_at <= l.completed_at
          GROUP BY l.line_id),
       settled AS (
         SELECT l.line_id, sum(n.cost_pesewas) AS cost
           FROM inv.pub_negative_stock_cost n
           JOIN inv.pub_movement m ON m.id = n.sale_movement_id
           JOIN lines l ON l.line_id = m.source_line_ref
          GROUP BY l.line_id)
       SELECT l.line_id, l.branch_id, l.channel, l.product_id, l.sold_uom, l.sold_qty::numeric(14,3)::text AS sold_qty,
              l.eggs::numeric(14,3)::text AS eggs, COALESCE(b.net, 0)::text AS net, COALESCE(b.tax, 0)::text AS tax,
              (COALESCE(c.cost, 0) + COALESCE(s.cost, 0))::text AS cost
         FROM lines l
         LEFT JOIN billed b ON b.line_id = l.line_id
         LEFT JOIN costed c ON c.line_id = l.line_id
         LEFT JOIN settled s ON s.line_id = l.line_id
        ORDER BY l.line_id`,
      [branchIds, period.from, period.to, EGG_UNIT],
    );
    return rows.map((r) => ({
      lineId: r.line_id,
      branchId: r.branch_id,
      channel: r.channel,
      productId: r.product_id,
      soldUom: r.sold_uom,
      soldQty: r.sold_qty,
      eggs: r.eggs,
      netPesewas: BigInt(r.net),
      taxPesewas: BigInt(r.tax),
      costPesewas: BigInt(r.cost),
    }));
  }

  async eggLosses(tx: Transaction, period: Period, branchIds: readonly string[]): Promise<EggLossRow[]> {
    // Eggs written off from stock (adjustment losses, a reversal taking back), by where the adjustment came from: a
    // pick's breakage, a failed delivery's write-off from the van, or else the store; and eggs a posted goods receipt
    // rejected, which never entered stock.
    const { rows } = await tx.query<{ branch_id: string; product_id: string; stage: EggLossRow['stage']; reason_code: string; reason: string | null; eggs: string; value: string | null }>(
      `WITH eggs AS (SELECT u.product_id FROM mdm.pub_product_unit u WHERE u.base_uom = $4 AND u.uom = $4),
       losses AS (
         SELECT m.branch_id, m.product_id,
                CASE WHEN p.stock_adjustment_id IS NOT NULL THEN 'AT_PICKING' WHEN w.write_off_document_id IS NOT NULL THEN 'AT_THE_DOOR' ELSE 'IN_STORE' END AS stage,
                COALESCE(o.reason_code, m.reason_code) AS reason_code,
                CASE WHEN m.reverses_movement_id IS NULL THEN m.qty_base ELSE -m.qty_base END AS qty,
                CASE WHEN m.reverses_movement_id IS NULL THEN m.value_pesewas ELSE -m.value_pesewas END AS value
           FROM inv.pub_movement m
           JOIN eggs e ON e.product_id = m.product_id
           LEFT JOIN inv.pub_movement o ON o.id = m.reverses_movement_id
           LEFT JOIN ord.pub_pick_breakage p ON p.stock_adjustment_id = COALESCE(o.source_document_id, m.source_document_id)
           LEFT JOIN del.pub_delivery_write_off w ON w.write_off_document_id = COALESCE(o.source_document_id, m.source_document_id)
          WHERE COALESCE(o.movement_type, m.movement_type) = 'ADJUST_LOSS' AND m.branch_id = ANY ($1::uuid[])
            AND (m.occurred_at AT TIME ZONE 'Africa/Accra')::date BETWEEN $2::date AND $3::date),
       rejected AS (
         SELECT g.branch_id, g.product_id, 'ON_RECEIPT' AS stage, g.rejection_reason_code AS reason_code, g.qty_rejected AS qty, NULL::bigint AS value
           FROM inv.pub_goods_receipt_rejection g
           JOIN eggs e ON e.product_id = g.product_id
          WHERE g.branch_id = ANY ($1::uuid[]) AND g.rejection_reason_code IS NOT NULL
            AND (g.posted_at AT TIME ZONE 'Africa/Accra')::date BETWEEN $2::date AND $3::date),
       every AS (SELECT * FROM losses UNION ALL SELECT * FROM rejected)
       SELECT a.branch_id, a.product_id, a.stage, a.reason_code, rc.description AS reason,
              sum(a.qty)::numeric(14,3)::text AS eggs, sum(a.value)::text AS value
         FROM every a
         LEFT JOIN mdm.pub_reason_code rc ON rc.code = a.reason_code
        GROUP BY a.branch_id, a.product_id, a.stage, a.reason_code, rc.description
       HAVING sum(a.qty) <> 0
        ORDER BY a.branch_id, a.stage, a.reason_code, a.product_id`,
      [branchIds, period.from, period.to, EGG_UNIT],
    );
    return rows.map((r) => ({
      branchId: r.branch_id,
      productId: r.product_id,
      stage: r.stage,
      reasonCode: r.reason_code,
      reason: r.reason ?? r.reason_code,
      eggs: r.eggs,
      valuePesewas: r.value === null ? null : BigInt(r.value),
    }));
  }
}
