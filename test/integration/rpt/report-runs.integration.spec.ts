import { randomUUID } from 'node:crypto';
import { ManualClock, Money } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ReportExports } from '../../../src/modules/rpt/application/report-exports';
import { ExceptionSweep } from '../../../src/modules/rpt';
import { readXlsx } from '../../../src/platform/spreadsheet/xlsx';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { SEED_RECEIPTS } from '../../../src/seed/farm-inv';
import { SEED_STORE_RECEIPT } from '../../../src/seed/farm-liv';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedCalendar } from '../../../src/seed/seed-calendar';
import { seedUnits } from '../../../src/seed/seed-units';
import { dailyReport, reported } from '../../support/daily-report';
import { documentWorker } from '../../support/documents';
import { stepUp, type TotpSession } from '../../support/fin';
import { consoleGet, consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type RoleCode, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The reports (B12 continued 7, FR-RPT-004, FR-RPT-005, CR-018, ADR-0106, A-405 to A-409) on the seeded farm with its
 * trading day: runReport answers every code listReportDefinitions lists in its contract example's columns, each tied
 * to its module of record to the pesewa; an export is made by the worker as PDF or XLSX with the screen's rows, recorded
 * and audited with its row count; a bulk export needs the bulk permission and a fresh step-up and reaches the daily
 * exception report; the Accountant runs the financial reports only; every wrong role is refused; a run's figures are
 * read as the reporting role, and a run the reporting connection's timeout cancels is FAILED.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TotpSession;
let manager: TestSession;
let accountant: TotpSession;
let otherOwner: TestSession;
const wrong = new Map<string, TestSession>();
let branchId: string;
/** The attempts the daily exception report is read for (B13 continued). */
const attempts = new Map<string, string>();
let period: { from: string; to: string };
const admin = () => database.pool('admin');

const run = (session: TestSession, code: string, body: object, key = randomUUID()) => consolePost(api.server, session, `/v1/reports/${code}/run`, key).send(body);
const exports = () => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ReportExports).run());

/** The seed's purchase receipts at cost, written out from the seed rather than read back (as the dashboard spec does). */
const RECEIVED = Money.sum([...SEED_RECEIPTS.filter((r) => r.kind === 'PURCHASE').flatMap((r) => r.lines), ...SEED_STORE_RECEIPT.lines].map((l) => Money.ofPesewas(l.valuePesewas))).toJsonInteger();

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true }));
  await documentWorker(api, database, clock).settle();
  const calendar = seedCalendar(clock.now());
  period = { from: calendar.stockReceivedOn, to: calendar.today };
  branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  const testBranch = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'TST'")).rows[0]!.id;
  const now = () => clock.now();
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }] }), now);
  manager = await enrolAndLogin(api.server, await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] }), now);
  accountant = await enrolAndLogin(api.server, await createUser(database, { name: 'Yaw Agyeman', grants: [{ role: 'ACCOUNTANT', branchId }] }), now);
  otherOwner = await enrolAndLogin(api.server, await createUser(database, { name: 'Kwabena Asare', grants: [{ role: 'OWNER', branchId: testBranch }] }), now);
  for (const role of ['STOREKEEPER', 'CASHIER', 'SALES', 'DRIVER', 'FARM_HAND'] as const satisfies readonly RoleCode[]) {
    wrong.set(role, await login(api.server, await createUser(database, { name: `Wrong ${role.toLowerCase()}`, grants: [{ role, branchId }] })));
  }
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('the report definitions', () => {
  it('lists every report to the Owner and the Manager, and the financial ones only to the Accountant', async () => {
    const codes = async (session: TestSession) => {
      const response = await consoleGet(api.server, session, '/v1/reports');
      expect(response.status, JSON.stringify(response.body)).toBe(200);
      return (response.body.data as { code: string; canExport: boolean; isBulk: boolean; formats: string[] }[]).map((d) => `${d.code}:${d.canExport}:${d.isBulk}:${d.formats.join('+')}`);
    };
    const operational = ['STOCK_ON_HAND', 'AGEING_STOCK', 'EXPIRING_LOTS', 'MORTALITY_RATE', 'FEED_CONVERSION', 'DELIVERY_PERFORMANCE'].map((c) => `${c}:true:false:SCREEN+PDF+XLSX`);
    const all = ['SALES_SUMMARY:true:false:SCREEN+PDF+XLSX', 'SALES_BY_CASHIER:true:false:SCREEN+PDF+XLSX', 'PURCHASES:true:false:SCREEN+PDF+XLSX', 'CUSTOMER_LIST:true:true:SCREEN+PDF+XLSX', ...operational];
    // B12 continued 10: the VAT return and the statement exports need fin.report.read (the Owner and the Accountant), the
    // exception report's export rpt.exceptions.read (the three); the exports are files only.
    const ledger = ['VAT_RETURN:true:false:SCREEN+PDF+XLSX', 'PROFIT_AND_LOSS:true:false:PDF+XLSX', 'BALANCE_SHEET:true:false:PDF+XLSX', 'TRIAL_BALANCE:true:false:PDF+XLSX'];
    const exceptions = 'DAILY_EXCEPTIONS:true:false:PDF+XLSX';
    // B12 continued 11: the egg reports, the sales and the margin to the three, breakage and stock to the Owner and the Manager.
    const eggSales = ['EGG_SALES_BY_SHOP:true:false:SCREEN+PDF+XLSX', 'EGG_CRATE_MARGIN:true:false:SCREEN+PDF+XLSX'];
    const eggStock = ['EGG_BREAKAGE:true:false:SCREEN+PDF+XLSX', 'EGG_STOCK_VALUATION:true:false:SCREEN+PDF+XLSX'];
    expect(await codes(owner)).toEqual([...all, ...ledger, exceptions, ...eggSales, ...eggStock]);
    expect(await codes(manager)).toEqual([...all, exceptions, ...eggSales, ...eggStock]);
    expect(await codes(accountant)).toEqual([...all.slice(0, 3), ...ledger, exceptions, ...eggSales]);
  });

  it('pages the list with a signed cursor', async () => {
    const first = await consoleGet(api.server, owner, '/v1/reports?limit=7');
    expect(first.body.data).toHaveLength(7);
    expect(first.body.page.hasMore).toBe(true);
    const second = await consoleGet(api.server, owner, `/v1/reports?limit=7&cursor=${encodeURIComponent(first.body.page.nextCursor as string)}`);
    expect((second.body.data as { code: string }[]).map((d) => d.code)).toEqual(['MORTALITY_RATE', 'FEED_CONVERSION', 'DELIVERY_PERFORMANCE', 'VAT_RETURN', 'PROFIT_AND_LOSS', 'BALANCE_SHEET', 'TRIAL_BALANCE']);
    expect(second.body.page.hasMore).toBe(true);
    const third = await consoleGet(api.server, owner, `/v1/reports?limit=7&cursor=${encodeURIComponent(second.body.page.nextCursor as string)}`);
    expect((third.body.data as { code: string }[]).map((d) => d.code)).toEqual(['DAILY_EXCEPTIONS', 'EGG_SALES_BY_SHOP', 'EGG_CRATE_MARGIN', 'EGG_BREAKAGE', 'EGG_STOCK_VALUATION']);
    expect(third.body.page).toEqual({ nextCursor: null, limit: 7, hasMore: false });
  });

  it('refuses every role without the report permission, on every report operation', async () => {
    for (const [role, session] of wrong) {
      expect((await consoleGet(api.server, session, '/v1/reports')).status, role).toBe(403);
      expect((await run(session, 'SALES_SUMMARY', { parameters: period, format: 'SCREEN' })).status, role).toBe(403);
      expect((await consoleGet(api.server, session, '/v1/report-runs')).status, role).toBe(403);
    }
  });
});

describe('each report on screen, tied to its module of record', () => {
  it('answers the sales summary in its columns, its total the completed orders’ gross, each order once', async () => {
    const response = await run(accountant, 'SALES_SUMMARY', { parameters: { ...period, branchId }, format: 'SCREEN' });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const body = response.body as { status: string; rowCount: number; result: { columns: { key: string }[]; rows: Record<string, number | string>[]; totals: Record<string, number> } };
    expect(body.status).toBe('READY');
    expect(body.result.columns.map((c) => c.key)).toEqual(['date', 'channel', 'paymentMethod', 'orders', 'grossPesewas']);
    const record = (
      await admin().query<{ n: number; gross: string }>(
        `SELECT count(*)::int AS n, COALESCE(sum(final_total_pesewas), 0)::text AS gross FROM ord.sales_order
          WHERE status = 'COMPLETED' AND branch_id = $1 AND (completed_at AT TIME ZONE 'Africa/Accra')::date BETWEEN $2::date AND $3::date`,
        [branchId, period.from, period.to],
      )
    ).rows[0]!;
    expect(record.n).toBeGreaterThan(0);
    expect(body.result.totals).toEqual({ orders: record.n, grossPesewas: Number(record.gross) });
    expect(Money.sum(body.result.rows.map((r) => Money.fromJsonInteger(r['grossPesewas'] as number))).toJsonInteger()).toBe(Number(record.gross));
    expect(body.rowCount).toBe(body.result.rows.length);
    // The same figure the dashboard's sales series answers for the period.
    const series = await consoleGet(api.server, owner, `/v1/dashboard/tiles/sales?branchId=${branchId}&from=${period.from}&to=${period.to}`);
    expect(series.body.sales.totalPesewas).toBe(Number(record.gross));
  });

  it('answers counter sales by cashier, each cashier’s gross their completed counter sales', async () => {
    const response = await run(owner, 'SALES_BY_CASHIER', { parameters: { ...period, branchId }, format: 'SCREEN' });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const result = response.body.result as { columns: { key: string }[]; rows: { cashier: string; sales: number; voids: number; grossPesewas: number }[]; totals: Record<string, number> };
    expect(result.columns.map((c) => c.key)).toEqual(['cashier', 'sales', 'voids', 'grossPesewas']);
    const byCashier = (
      await admin().query<{ name: string; n: number; gross: string }>(
        `SELECT p.display_name AS name, count(*)::int AS n, sum(o.final_total_pesewas)::text AS gross
           FROM ord.sales_order o JOIN iam.principal p ON p.id = o.salesperson_id
          WHERE o.status = 'COMPLETED' AND o.channel = 'POS' AND o.branch_id = $1 AND (o.completed_at AT TIME ZONE 'Africa/Accra')::date BETWEEN $2::date AND $3::date
          GROUP BY p.display_name ORDER BY p.display_name`,
        [branchId, period.from, period.to],
      )
    ).rows;
    expect(byCashier.length).toBeGreaterThan(0);
    expect(result.rows.filter((r) => r.sales > 0).map((r) => [r.cashier, r.sales, r.grossPesewas])).toEqual(byCashier.map((c) => [c.name, c.n, Number(c.gross)]));
    expect(result.totals['grossPesewas']).toBe(Money.sum(byCashier.map((c) => Money.ofPesewas(BigInt(c.gross)))).toJsonInteger());
  });

  it('answers purchases, the goods received equal to the seed’s purchase receipts at cost', async () => {
    const response = await run(accountant, 'PURCHASES', { parameters: { ...period, branchId }, format: 'SCREEN' });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const result = response.body.result as { columns: { key: string }[]; rows: { kind: string; valuePesewas: number; supplier: string; reference: string }[]; totals: Record<string, number> };
    expect(result.columns.map((c) => c.key)).toEqual(['date', 'kind', 'reference', 'supplier', 'valuePesewas']);
    expect(result.totals['receivedPesewas']).toBe(RECEIVED);
    const receipts = result.rows.filter((r) => r.kind === 'GOODS_RECEIPT');
    expect(receipts).toHaveLength([...SEED_RECEIPTS.filter((r) => r.kind === 'PURCHASE'), SEED_STORE_RECEIPT].length);
    expect(receipts.every((r) => r.supplier.length > 0 && r.reference.length > 0)).toBe(true);
    const invoiced = (
      await admin().query<{ net: string }>(
        `SELECT COALESCE(sum(net_pesewas), 0)::text AS net FROM pur.supplier_invoice WHERE kind = 'INVOICE' AND status IN ('APPROVED', 'PAID') AND branch_id = $1 AND invoice_date BETWEEN $2::date AND $3::date`,
        [branchId, period.from, period.to],
      )
    ).rows[0]!.net;
    expect(result.totals['invoicedPesewas']).toBe(Number(invoiced));
  });

  it('answers the customer list to the Manager, the live customers by name; the Accountant is refused it', async () => {
    const response = await run(manager, 'CUSTOMER_LIST', { parameters: {}, format: 'SCREEN' });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const result = response.body.result as { columns: { key: string }[]; rows: { publicId: string; name: string }[]; totals: null };
    expect(result.columns.map((c) => c.key)).toEqual(['publicId', 'name', 'phone', 'tier']);
    const live = (await admin().query<{ n: number }>("SELECT count(*)::int AS n FROM mdm.customer WHERE deleted_at IS NULL AND status <> 'ANONYMISED'")).rows[0]!.n;
    expect(result.rows).toHaveLength(live);
    expect(result.totals).toBeNull();
    expect((await run(accountant, 'CUSTOMER_LIST', { parameters: {}, format: 'SCREEN' })).status).toBe(403);
  });

  it('records every run with its row count and audits it, and keeps no row of the report', async () => {
    const response = await run(manager, 'SALES_SUMMARY', { parameters: period, format: 'SCREEN' });
    const id = response.body.id as string;
    const row = (await admin().query('SELECT report_code, format, status, row_count, file_id, parameters, actor_id FROM rpt.report_run WHERE id = $1', [id])).rows[0];
    expect(row).toMatchObject({ report_code: 'SALES_SUMMARY', format: 'SCREEN', status: 'READY', row_count: (response.body.result as { rows: unknown[] }).rows.length, file_id: null, parameters: period });
    const audit = (await admin().query("SELECT action, entity_type, convert_from(after, 'UTF8')::jsonb AS after FROM platform.audit_event WHERE entity_id = $1", [id])).rows;
    expect(audit).toEqual([{ action: 'REPORT_RUN', entity_type: 'ReportRun', after: { reportCode: 'SALES_SUMMARY', format: 'SCREEN', status: 'READY', rowCount: row.row_count, parameters: period } }]);
    await expect(admin().query("UPDATE rpt.report_run SET row_count = 0 WHERE id = $1", [id])).rejects.toThrow();
  });
});

describe('the parameters and the codes', () => {
  it('refuses an unknown parameter (400), an impossible period (422) and a code it does not answer (404)', async () => {
    const unknown = await run(owner, 'SALES_SUMMARY', { parameters: { ...period, shop: 'DDW' }, format: 'SCREEN' });
    expect(unknown.status).toBe(400);
    expect(unknown.body.error.details[0].field).toBe('/parameters/shop');
    const backwards = await run(owner, 'SALES_SUMMARY', { parameters: { from: period.to, to: period.from }, format: 'SCREEN' });
    expect(backwards.status).toBe(422);
    expect(backwards.body.error.code).toBe('REPORT_PERIOD_INVALID');
    expect((await run(owner, 'NO_SUCH_REPORT', { parameters: {}, format: 'SCREEN' })).status).toBe(404);
    expect((await run(owner, 'SALES_SUMMARY', { parameters: period, format: 'CSV' })).status).toBe(400);
  });

  it('refuses a branch the caller does not hold, and reads only the caller’s own branches without one', async () => {
    const elsewhere = await run(otherOwner, 'SALES_SUMMARY', { parameters: { ...period, branchId }, format: 'SCREEN' });
    expect(elsewhere.status).toBe(403);
    const own = await run(otherOwner, 'SALES_SUMMARY', { parameters: period, format: 'SCREEN' });
    expect(own.status).toBe(201);
    expect(own.body.result.totals).toEqual({ orders: 0, grossPesewas: 0 });
  });

  it('answers a replay with the run it recorded, without its rows, and a changed body with 409', async () => {
    const key = randomUUID();
    const first = await run(accountant, 'PURCHASES', { parameters: period, format: 'SCREEN' }, key);
    const again = await run(accountant, 'PURCHASES', { parameters: period, format: 'SCREEN' }, key);
    expect(again.status).toBe(201);
    expect(again.body).toEqual({ ...first.body, result: null });
    expect((await run(accountant, 'PURCHASES', { parameters: { ...period, branchId }, format: 'SCREEN' }, key)).status).toBe(409);
    expect((await admin().query('SELECT count(*)::int AS n FROM rpt.report_run WHERE id = $1', [first.body.id])).rows[0].n).toBe(1);
  });
});

describe('exports', () => {
  it('queues an export, makes it in the worker as a workbook with the screen’s rows, audits it and links it for five minutes', async () => {
    const screen = await run(accountant, 'SALES_SUMMARY', { parameters: { ...period, branchId }, format: 'SCREEN' });
    const queued = await run(accountant, 'SALES_SUMMARY', { parameters: { ...period, branchId }, format: 'XLSX' });
    expect(queued.status, JSON.stringify(queued.body)).toBe(202);
    expect(queued.body).toMatchObject({ status: 'QUEUED', rowCount: null, result: null, file: null, format: 'XLSX' });
    const id = queued.body.id as string;
    expect((await consoleGet(api.server, accountant, `/v1/report-runs/${id}`)).body.status).toBe('QUEUED');
    expect(await exports()).toEqual({ ready: 1, failed: 0 });
    const done = await consoleGet(api.server, accountant, `/v1/report-runs/${id}`);
    expect(done.status).toBe(200);
    const rows = (screen.body.result as { rows: unknown[] }).rows.length;
    expect(done.body).toMatchObject({ status: 'READY', rowCount: rows, result: null });
    expect(BigInt(Date.parse(done.body.file.expiresAt as string)) - BigInt(clock.now().getTime())).toBe(300_000n);
    const file = (await admin().query('SELECT f.purpose, f.classification, f.owner_module, f.content_type, f.created_by FROM rpt.report_run r JOIN platform.stored_file f ON f.id = r.file_id WHERE r.id = $1', [id])).rows[0];
    expect(file).toEqual({ purpose: 'EXPORT', classification: 'CONFIDENTIAL', owner_module: 'rpt', content_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', created_by: (await principalOf(accountant)) });
    const bytes = Buffer.from(await (await fetch(done.body.file.url as string)).arrayBuffer());
    const sheet = readXlsx(bytes, 1_000);
    expect(sheet[0]).toEqual(['Date', 'Channel', 'Paid by', 'Orders', 'Gross (GHS)']);
    expect(sheet.slice(1, -1)).toHaveLength(rows);
    expect(sheet.at(-1)![4]).toBe(Money.ofPesewas(BigInt(screen.body.result.totals.grossPesewas as number)).toDecimalString());
    const audit = (await admin().query("SELECT actor_id, convert_from(after, 'UTF8')::jsonb AS after FROM platform.audit_event WHERE action = 'EXPORT' AND entity_id = $1", [id])).rows;
    expect(audit).toHaveLength(1);
    expect(audit[0].after).toMatchObject({ entity: 'SALES_SUMMARY', format: 'XLSX', rowCount: rows, bulk: false });
    expect(audit[0].actor_id).toBe(await principalOf(accountant));
    expect((await admin().query('SELECT count(*)::int AS n FROM rpt.report_export_request WHERE id = $1', [id])).rows[0].n).toBe(0);
  });

  it('makes a PDF the same way', async () => {
    const queued = await run(owner, 'PURCHASES', { parameters: { ...period, branchId }, format: 'PDF' });
    expect(queued.status).toBe(202);
    expect(await exports()).toEqual({ ready: 1, failed: 0 });
    const done = await consoleGet(api.server, owner, `/v1/report-runs/${queued.body.id as string}`);
    const bytes = Buffer.from(await (await fetch(done.body.file.url as string)).arrayBuffer());
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(bytes.toString('latin1')).toContain('Purchases: goods received and supplier invoices');
  });

  it('needs the bulk permission and a fresh step-up for the customer list, and puts the export on the exception report', async () => {
    expect((await run(manager, 'CUSTOMER_LIST', { parameters: {}, format: 'XLSX' })).status).toBe(403);
    // The Owner's step-up at login has gone stale (five minutes).
    clock.advanceBy(600_000);
    const stale = await run(owner, 'CUSTOMER_LIST', { parameters: {}, format: 'XLSX' });
    expect(stale.status).toBe(403);
    expect(stale.body.error.code).toBe('STEP_UP_REQUIRED');
    expect((await admin().query("SELECT count(*)::int AS n FROM rpt.report_export_request WHERE report_code = 'CUSTOMER_LIST'")).rows[0].n).toBe(0);
    await stepUp(api.server, owner, clock);
    const queued = await run(owner, 'CUSTOMER_LIST', { parameters: {}, format: 'XLSX' });
    expect(queued.status, JSON.stringify(queued.body)).toBe(202);
    attempts.set('bulk', queued.body.id as string);
    expect(await exports()).toEqual({ ready: 1, failed: 0 });
    const live = (await admin().query<{ n: number }>("SELECT count(*)::int AS n FROM mdm.customer WHERE deleted_at IS NULL AND status <> 'ANONYMISED'")).rows[0]!.n;
    const audit = (await admin().query("SELECT convert_from(after, 'UTF8')::jsonb AS after FROM platform.audit_event WHERE action = 'EXPORT' AND entity_id = $1", [queued.body.id])).rows[0];
    expect(audit.after).toMatchObject({ entity: 'CUSTOMER_LIST', rowCount: live, bulk: true });
    await runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ExceptionSweep).run());
    const item = (await admin().query("SELECT kind, source_kind, severity, abuse_cases, subject_doc_type FROM rpt.exception_item WHERE subject_document_ref = $1", [queued.body.id])).rows;
    expect(item).toEqual([{ kind: 'BULK_EXPORT', source_kind: 'BULK', severity: 'REVIEW', abuse_cases: [9, 76], subject_doc_type: 'REPORT_RUN' }]);
  });

  it('puts the customer list export and the refused asks on the Owner’s daily exception report under abuse case 76: BULK_EXPORT with the Owner and the run, AUTHORISATION_FAILURE with the Manager and the other branch’s Owner (B13 continued)', async () => {
    const people = new Map((await admin().query<{ id: string; name: string }>('SELECT id, display_name AS name FROM iam.principal')).rows.map((r) => [r.id, r.name]));
    const asker = (await admin().query<{ actor_id: string }>("SELECT actor_id FROM platform.audit_event WHERE action = 'EXPORT' AND entity_id = $1", [attempts.get('bulk')!])).rows[0]!.actor_id;
    const items = await dailyReport(api, database, { clock, branchId, owner });
    expect(reported(items, { kind: 'BULK_EXPORT', abuseCase: 76, actorId: asker, amountPesewas: null, subjectId: attempts.get('bulk')! })).toMatchObject({ abuseCases: [9, 76] });
    const refused = items.filter((i) => i.kind === 'AUTHORISATION_FAILURE' && String(i.details['permission'] ?? '').startsWith('rpt.report.'));
    expect(refused.length, 'the report asks refused').toBeGreaterThan(0);
    for (const item of refused) {
      expect(item.abuseCases, `${String(item.details['permission'])} refused to ${people.get(item.actor!.id)!}`).toEqual([8, 76]);
    }
  });

  it('fails an export whose asker lost the export permission before the worker made it', async () => {
    const queued = await run(accountant, 'PURCHASES', { parameters: period, format: 'XLSX' });
    expect(queued.status).toBe(202);
    const role = (await admin().query<{ id: string }>("SELECT id FROM iam.role WHERE code = 'ACCOUNTANT'")).rows[0]!.id;
    await admin().query("DELETE FROM iam.role_permission WHERE role_id = $1 AND permission_code = 'rpt.report.export'", [role]);
    try {
      expect(await exports()).toEqual({ ready: 0, failed: 1 });
    } finally {
      await admin().query("INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by) VALUES ($1, 'rpt.report.export', $2, $2)", [role, SYSTEM_PRINCIPAL]);
    }
    const done = await consoleGet(api.server, accountant, `/v1/report-runs/${queued.body.id as string}`);
    expect(done.body).toMatchObject({ status: 'FAILED', rowCount: null, file: null });
    expect((await admin().query("SELECT failure_code FROM rpt.report_run WHERE id = $1", [queued.body.id])).rows[0].failure_code).toBe('NO_LONGER_PERMITTED');
  });

  it('shows each person only their own runs, newest first, and answers anyone else’s as not found', async () => {
    const mine = await consoleGet(api.server, accountant, '/v1/report-runs?limit=100');
    expect(mine.status).toBe(200);
    const runs = mine.body.data as { id: string; createdBy: { id: string } }[];
    expect(runs.length).toBeGreaterThan(3);
    expect(runs.every((r) => r.createdBy.id === runs[0]!.createdBy.id)).toBe(true);
    expect(runs.map((r) => r.id)).toEqual([...runs.map((r) => r.id)].sort().reverse());
    expect((await consoleGet(api.server, owner, `/v1/report-runs/${runs[0]!.id}`)).status).toBe(404);
    expect((await consoleGet(api.server, owner, `/v1/report-runs/${randomUUID()}`)).status).toBe(404);
  });
});

describe('the reporting connection', () => {
  it('reads a report as the reporting role, which cannot read the module tables beneath it', async () => {
    const client = await database.pool('report').connect();
    try {
      await expect(client.query('SELECT count(*) FROM ord.sales_order')).rejects.toThrow(/permission denied/);
      await expect(client.query('SELECT count(*) FROM mdm.customer')).rejects.toThrow(/permission denied/);
      for (const view of ['pay.pub_order_payment', 'pur.pub_supplier_invoice', 'inv.pub_goods_receipt_ref', 'mdm.pub_customer_list', 'rpt.report_definition', 'rpt.report_run']) {
        await client.query(`SELECT count(*) FROM ${view}`);
      }
      await expect(client.query('SELECT count(*) FROM rpt.report_export_request')).rejects.toThrow(/permission denied/);
    } finally {
      client.release();
    }
  });

  it('records a run the reporting connection’s statement timeout cancelled as FAILED, and the counter’s tables stay free', async () => {
    const slow = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200', DB_REPORT_STATEMENT_TIMEOUT_MS: '500' } });
    const blocker = await admin().connect();
    try {
      const session = await enrolAndLogin(slow.server, await createUser(database, { name: 'Efua Asante', grants: [{ role: 'MANAGER', branchId }] }), () => clock.now());
      await blocker.query('BEGIN');
      await blocker.query('LOCK TABLE ord.sales_order IN ACCESS EXCLUSIVE MODE');
      const response = await consolePost(slow.server, session, '/v1/reports/SALES_SUMMARY/run').send({ parameters: period, format: 'SCREEN' });
      await blocker.query('ROLLBACK');
      expect(response.status, JSON.stringify(response.body)).toBe(201);
      expect(response.body).toMatchObject({ status: 'FAILED', rowCount: null, result: null });
      expect((await admin().query('SELECT status, failure_code FROM rpt.report_run WHERE id = $1', [response.body.id])).rows[0]).toEqual({ status: 'FAILED', failure_code: 'TIMED_OUT' });
    } finally {
      await blocker.query('ROLLBACK').catch(() => undefined);
      blocker.release();
      await slow.close();
    }
  });
});

async function principalOf(session: TestSession): Promise<string> {
  const response = await consoleGet(api.server, session, '/v1/auth/session');
  return response.body.principal?.id ?? response.body.session?.principalId ?? response.body.principalId;
}
