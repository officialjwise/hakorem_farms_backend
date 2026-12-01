import { randomUUID } from 'node:crypto';
import { ManualClock, Money, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ReportExports } from '../../../src/modules/rpt/application/report-exports';
import { addDays, daysBetween } from '../../../src/modules/rpt/domain/dashboard';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { readXlsx } from '../../../src/platform/spreadsheet/xlsx';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { documentWorker } from '../../support/documents';
import { consoleGet, consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type RoleCode, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The operational reports (B12 continued 8, FR-RPT-002, ADR-0106, A-411 to A-415) on the seeded farm with its trading
 * day: the stock reports valued line by line as inventory values its stock on hand, to the pesewa; the as-of and window
 * rules; each of the six reports exported as PDF and XLSX by the worker with the screen's rows; every role without
 * rpt.report.operational refused, the Accountant included. The mortality and feed conversion reports are tied to LIV's
 * own growth read in `test/integration/liv/growth-breeding.integration.spec.ts`, delivery performance to DEL's deliveries
 * in `test/integration/del/routes.integration.spec.ts`.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession;
let manager: TestSession;
let accountant: TestSession;
const wrong = new Map<string, TestSession>();
let branchId: string;
let today: string;
const admin = () => database.pool('admin');

const CODES = ['STOCK_ON_HAND', 'AGEING_STOCK', 'EXPIRING_LOTS', 'MORTALITY_RATE', 'FEED_CONVERSION', 'DELIVERY_PERFORMANCE'] as const;
const run = (session: TestSession, code: string, body: object, key = randomUUID()) => consolePost(api.server, session, `/v1/reports/${code}/run`, key).send(body);
const exports = () => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ReportExports).run());
const parametersOf = (code: (typeof CODES)[number]) =>
  code === 'STOCK_ON_HAND' || code === 'AGEING_STOCK' ? { branchId } : code === 'EXPIRING_LOTS' ? { from: today, to: addDays(today, 60), branchId } : { from: addDays(today, -30), to: today, branchId };

interface Result {
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | null>[];
  totals: Record<string, string | number>;
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true }));
  await documentWorker(api, database, clock).settle();
  today = toBusinessDate(clock.now());
  branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  const now = () => clock.now();
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }] }), now);
  manager = await enrolAndLogin(api.server, await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] }), now);
  accountant = await enrolAndLogin(api.server, await createUser(database, { name: 'Yaw Agyeman', grants: [{ role: 'ACCOUNTANT', branchId }] }), now);
  for (const role of ['STOREKEEPER', 'CASHIER', 'SALES', 'DRIVER', 'FARM_HAND'] as const satisfies readonly RoleCode[]) {
    wrong.set(role, await login(api.server, await createUser(database, { name: `Wrong ${role.toLowerCase()}`, grants: [{ role, branchId }] })));
  }
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('who runs the operational reports', () => {
  it('lists the six to the Owner and the Manager, not to the Accountant', async () => {
    const codes = async (session: TestSession) => ((await consoleGet(api.server, session, '/v1/reports?limit=100')).body.data as { code: string }[]).map((d) => d.code);
    expect(await codes(owner)).toEqual(expect.arrayContaining([...CODES]));
    expect(await codes(manager)).toEqual(expect.arrayContaining([...CODES]));
    expect((await codes(accountant)).filter((c) => (CODES as readonly string[]).includes(c))).toEqual([]);
  });

  it('refuses the Accountant and every role without the report permission, on every one of the six', async () => {
    for (const code of CODES) {
      expect((await run(accountant, code, { parameters: parametersOf(code), format: 'SCREEN' })).status, code).toBe(403);
      for (const [role, session] of wrong) expect((await run(session, code, { parameters: parametersOf(code), format: 'SCREEN' })).status, `${code} ${role}`).toBe(403);
    }
  });
});

describe('the stock reports, valued as inventory values each line', () => {
  it('answers stock on hand in its columns, its total inventory’s own value at cost of the branch’s stock on hand', async () => {
    const response = await run(manager, 'STOCK_ON_HAND', { parameters: { branchId }, format: 'SCREEN' });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect(response.body.parameters).toEqual({ to: today, branchId });
    const result = response.body.result as Result;
    expect(result.columns.map((c) => c.key)).toEqual(['location', 'product', 'qty', 'uom', 'valueAtCostPesewas']);
    const inventory = await consoleGet(api.server, manager, `/v1/stock/on-hand?branchId=${branchId}&limit=1`);
    expect(inventory.status, JSON.stringify(inventory.body)).toBe(200);
    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.totals['valueAtCostPesewas']).toBe(inventory.body.totalValueAtCostPesewas);
    expect(Money.sum(result.rows.map((r) => Money.fromJsonInteger(r['valueAtCostPesewas'] as number))).toJsonInteger()).toBe(inventory.body.totalValueAtCostPesewas);
    expect(response.body.rowCount).toBe(result.rows.length);
  });

  it('ages each lot of goods on hand, each lot valued as inventory values its lines', async () => {
    const response = await run(owner, 'AGEING_STOCK', { parameters: { to: today, branchId }, format: 'SCREEN' });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const result = response.body.result as Result;
    expect(result.columns.map((c) => c.key)).toEqual(['lot', 'product', 'receivedOn', 'ageDays', 'qty', 'valueAtCostPesewas']);
    expect(result.rows.length).toBeGreaterThan(0);
    for (const row of result.rows) {
      const unit = (await admin().query<{ id: string; day: string }>(
        `SELECT u.id, to_char(COALESCE(u.produced_on, (SELECT min(m.occurred_at) FROM inv.stock_movement m WHERE m.stock_unit_id = u.id) AT TIME ZONE 'Africa/Accra'), 'YYYY-MM-DD') AS day
           FROM inv.stock_unit u WHERE u.identifier = $1`,
        [row['lot']],
      )).rows[0]!;
      expect(row['receivedOn']).toBe(unit.day);
      expect(row['ageDays']).toBe(daysBetween(unit.day, today));
      const lines = await consoleGet(api.server, owner, `/v1/stock/on-hand?branchId=${branchId}&stockUnitId=${unit.id}&limit=100`);
      expect(row['valueAtCostPesewas'], String(row['lot'])).toBe(lines.body.totalValueAtCostPesewas);
    }
    expect(result.totals['valueAtCostPesewas']).toBe(Money.sum(result.rows.map((r) => Money.fromJsonInteger(r['valueAtCostPesewas'] as number))).toJsonInteger());
  });

  it('lists the lots expiring inside a window that may run into the future, each as inventory lists it', async () => {
    const window = { from: today, to: addDays(today, 90) };
    const response = await run(manager, 'EXPIRING_LOTS', { parameters: { ...window, branchId }, format: 'SCREEN' });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const result = response.body.result as Result;
    expect(result.columns.map((c) => c.key)).toEqual(['lot', 'product', 'location', 'expiresOn', 'daysToExpiry', 'qty', 'valueAtCostPesewas']);
    const expected = (
      await admin().query<{ lot: string; expires: string; qty: string }>(
        `SELECT u.identifier AS lot, to_char(u.expires_on, 'YYYY-MM-DD') AS expires, b.on_hand_qty::text AS qty
           FROM inv.stock_balance b JOIN inv.stock_unit u ON u.id = b.stock_unit_id JOIN mdm.location l ON l.id = b.location_id
          WHERE b.branch_id = $1 AND NOT l.is_virtual AND u.tracking = 'LOT' AND b.on_hand_qty > 0 AND u.expires_on BETWEEN $2::date AND $3::date
          ORDER BY u.expires_on, u.identifier, l.name`,
        [branchId, window.from, window.to],
      )
    ).rows;
    expect(expected.length).toBeGreaterThan(0);
    expect(result.rows.map((r) => [r['lot'], r['expiresOn'], r['qty']])).toEqual(expected.map((e) => [e.lot, e.expires, e.qty]));
    for (const row of result.rows) expect(row['daysToExpiry']).toBe(daysBetween(today, row['expiresOn'] as string));
  });

  it('reads stock as it stands today only, and a window of expiry dates not backwards or longer than 92 days', async () => {
    const yesterday = await run(manager, 'STOCK_ON_HAND', { parameters: { to: addDays(today, -1) }, format: 'SCREEN' });
    expect(yesterday.status).toBe(422);
    expect(yesterday.body.error).toMatchObject({ code: 'REPORT_PERIOD_INVALID', details: [{ field: '/parameters/to', code: 'BEFORE_TODAY' }] });
    const tomorrow = await run(manager, 'AGEING_STOCK', { parameters: { to: addDays(today, 1) }, format: 'SCREEN' });
    expect(tomorrow.body.error.details).toEqual([expect.objectContaining({ code: 'IN_THE_FUTURE' })]);
    expect((await run(manager, 'STOCK_ON_HAND', { parameters: { from: today }, format: 'SCREEN' })).body.error.details).toEqual([expect.objectContaining({ field: '/parameters/from' })]);
    const backwards = await run(manager, 'EXPIRING_LOTS', { parameters: { from: addDays(today, 10), to: today }, format: 'SCREEN' });
    expect(backwards.body.error.details).toEqual([expect.objectContaining({ code: 'FROM_AFTER_TO' })]);
    const long = await run(manager, 'EXPIRING_LOTS', { parameters: { from: today, to: addDays(today, 92) }, format: 'SCREEN' });
    expect(long.body.error.details).toEqual([expect.objectContaining({ code: 'PERIOD_TOO_LONG' })]);
    const future = await run(manager, 'MORTALITY_RATE', { parameters: { from: today, to: addDays(today, 1) }, format: 'SCREEN' });
    expect(future.body.error.details).toEqual([expect.objectContaining({ code: 'IN_THE_FUTURE' })]);
  });
});

describe('every operational report as PDF and XLSX', () => {
  it('makes each of the six as a workbook and as a PDF with the screen’s rows and totals', async () => {
    for (const code of CODES) {
      const screen = await run(manager, code, { parameters: parametersOf(code), format: 'SCREEN' });
      expect(screen.status, `${code} ${JSON.stringify(screen.body)}`).toBe(201);
      const result = screen.body.result as Result;
      for (const format of ['XLSX', 'PDF'] as const) {
        const queued = await run(manager, code, { parameters: parametersOf(code), format });
        expect(queued.status, `${code} ${format} ${JSON.stringify(queued.body)}`).toBe(202);
        expect(await exports(), `${code} ${format}`).toEqual({ ready: 1, failed: 0 });
        const done = await consoleGet(api.server, manager, `/v1/report-runs/${queued.body.id as string}`);
        expect(done.body, `${code} ${format}`).toMatchObject({ status: 'READY', rowCount: result.rows.length, format });
        const bytes = Buffer.from(await (await fetch(done.body.file.url as string)).arrayBuffer());
        if (format === 'PDF') {
          expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
          continue;
        }
        const sheet = readXlsx(bytes, 1_000);
        expect(sheet[0]![0], code).toBe(result.columns[0]!.label);
        expect(sheet.slice(1, -1), code).toHaveLength(result.rows.length);
      }
    }
  });
});
