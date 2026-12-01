import { randomUUID } from 'node:crypto';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ReportingFacts } from '../../../src/modules/rpt/application/reporting-facts';
import { addDays } from '../../../src/modules/rpt/domain/dashboard';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { documentWorker } from '../../support/documents';
import { consolePost, createUser, enrolAndLogin, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The reporting facts and FR-RPT-010's nightly comparison (B12 continued 9, ADR-0108, A-417, A-418) on the seeded farm
 * with its trading day: the daily sales totals projected from ORD's completed sales and rebuilt to the same rows; the
 * day's stock position taken once, valued to the pesewa as the stock report values it; a projected total changed by 1
 * pesewa, and a stock line changed by one unit, reported by the next nightly job as `rpt.ProjectionDriftDetected` with
 * both figures and left as they were; the reporting role reads the facts and cannot write them.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let manager: TestSession;
let branchId: string;
let today: string;
const admin = () => database.pool('admin');
const facts = () => api.app.get(ReportingFacts);
const asSystem = <T>(fn: () => Promise<T>) => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), fn);

interface DriftPayload {
  projection: string;
  from: string;
  to: string;
  measure: string;
  projectedTotal: string;
  ofRecordTotal: string;
  differenceCount: number;
  differences: { date: string; branchId: string; key: string; projected: string; ofRecord: string }[];
}

const drifts = async () =>
  (await admin().query<{ payload: DriftPayload }>("SELECT payload FROM platform.outbox_message WHERE event_type = 'rpt.ProjectionDriftDetected' ORDER BY id")).rows.map((r) => r.payload);

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true }));
  await documentWorker(api, database, clock).settle();
  today = toBusinessDate(clock.now());
  branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  manager = await enrolAndLogin(api.server, await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] }), () => clock.now());
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

const salesByDay = async (sql: string) =>
  (await admin().query<{ day: string; branch_id: string; channel: string; n: number; gross: string }>(sql)).rows.map((r) => `${r.day}|${r.branch_id}|${r.channel}|${String(r.n)}|${r.gross}`).sort();
const PROJECTED = "SELECT business_date::text AS day, branch_id, channel, count(*)::int AS n, sum(gross_pesewas)::text AS gross FROM rpt.sale_fact GROUP BY 1, 2, 3";
const OF_RECORD = "SELECT business_date::text AS day, branch_id, channel, count(*)::int AS n, sum(gross_pesewas)::text AS gross FROM ord.pub_completed_sale GROUP BY 1, 2, 3";

describe('the daily sales totals (rpt.sale_fact)', () => {
  it("are projected from every completed sale's event, one row per sale, and equal ORD's own totals by day, branch and channel", async () => {
    const projected = await salesByDay(PROJECTED);
    expect(projected.length).toBeGreaterThan(0);
    expect(projected).toEqual(await salesByDay(OF_RECORD));
    const checkpoint = await admin().query("SELECT last_message_id FROM rpt.projection_checkpoint WHERE projector = 'rpt.reporting-facts'");
    expect(checkpoint.rows[0]).toBeDefined();
  });

  it('are rebuilt from ORD’s published sales to the same rows, a lost row made again', async () => {
    const before = await salesByDay(PROJECTED);
    await admin().query('DELETE FROM rpt.sale_fact WHERE order_ref = (SELECT order_ref FROM rpt.sale_fact ORDER BY order_ref LIMIT 1)');
    expect(await salesByDay(PROJECTED)).not.toEqual(before);
    const rebuilt = await asSystem(() => facts().rebuild());
    expect(rebuilt.sales).toBe(Number((await admin().query<{ n: number }>('SELECT count(*)::int AS n FROM ord.pub_completed_sale')).rows[0]!.n));
    expect(await salesByDay(PROJECTED)).toEqual(before);
  });

  it('are written only through their function: the application, the worker and the reporting role cannot write them, and the reporting role reads them', async () => {
    for (const role of ['app', 'worker', 'report'] as const) {
      await expect(database.pool(role).query('DELETE FROM rpt.sale_fact'), role).rejects.toThrow(/permission denied/);
      await expect(database.pool(role).query('UPDATE rpt.stock_position_fact SET on_hand_qty = 0'), role).rejects.toThrow(/permission denied/);
    }
    await expect(database.pool('report').query('SELECT count(*) FROM rpt.sale_fact')).resolves.toBeDefined();
    await expect(database.pool('report').query('SELECT rpt.refresh_sale_facts(NULL, NULL)')).rejects.toThrow(/permission denied/);
  });
});

describe('the daily stock position and the nightly comparison (FR-RPT-010)', () => {
  it("takes the day's stock position once, each line valued as the stock report values it", async () => {
    const first = await asSystem(() => facts().closeStock(today));
    expect(first.taken).toBe(true);
    expect(first.lines).toBeGreaterThan(0);
    expect(await asSystem(() => facts().closeStock(today))).toEqual({ taken: false, lines: 0 });
    const report = await consolePost(api.server, manager, '/v1/reports/STOCK_ON_HAND/run', randomUUID()).send({ parameters: { branchId }, format: 'SCREEN' });
    expect(report.status, JSON.stringify(report.body)).toBe(201);
    const closed = await admin().query<{ value: string; n: number }>('SELECT sum(value_pesewas)::text AS value, count(*)::int AS n FROM rpt.stock_position_fact WHERE as_of_date = $1 AND branch_id = $2', [today, branchId]);
    expect(BigInt(closed.rows[0]!.value)).toBe(BigInt(report.body.result.totals.valueAtCostPesewas as string | number));
    const close = await admin().query<{ exact: boolean }>('SELECT ledger_mark = (SELECT max(recorded_at) FROM inv.stock_movement) AS exact FROM rpt.stock_close WHERE as_of_date = $1', [today]);
    expect(close.rows[0]!.exact).toBe(true);
  });

  it('finds nothing to report the next night when every fact matches its module of record', async () => {
    clock.set(new Date(Date.parse(`${addDays(today, 1)}T00:20:00Z`)));
    const night = await asSystem(() => facts().nightly());
    expect(night.drifted).toBe(false);
    expect(await drifts()).toEqual([]);
  });

  it('reports a projected sales total changed by 1 pesewa with both figures, and corrects nothing', async () => {
    const target = (await admin().query<{ order_ref: string; channel: string; gross_pesewas: string }>('SELECT order_ref, channel, gross_pesewas::text FROM rpt.sale_fact WHERE business_date = $1 AND branch_id = $2 ORDER BY order_ref LIMIT 1', [today, branchId])).rows[0]!;
    await admin().query('UPDATE rpt.sale_fact SET gross_pesewas = gross_pesewas + 1 WHERE order_ref = $1', [target.order_ref]);
    const ofRecord = (await admin().query<{ gross: string }>('SELECT sum(gross_pesewas)::text AS gross FROM ord.pub_completed_sale WHERE business_date = $1 AND branch_id = $2 AND channel = $3', [today, branchId, target.channel])).rows[0]!.gross;
    const report = await asSystem(() => facts().compare(addDays(today, 1)));
    expect(report.drifted).toBe(true);
    expect(report.sales).toEqual({ differences: 1, projected: (BigInt(ofRecord) + 1n).toString(), ofRecord });
    const [event] = await drifts();
    expect(event).toEqual({
      projection: 'rpt.sale_fact',
      from: addDays(today, -91),
      to: today,
      measure: 'PESEWAS',
      projectedTotal: (BigInt(ofRecord) + 1n).toString(),
      ofRecordTotal: ofRecord,
      differenceCount: 1,
      differences: [{ date: today, branchId, key: target.channel, projected: (BigInt(ofRecord) + 1n).toString(), ofRecord }],
    });
    // Nothing corrected: the altered row stands until someone rebuilds.
    expect((await admin().query<{ g: string }>('SELECT gross_pesewas::text AS g FROM rpt.sale_fact WHERE order_ref = $1', [target.order_ref])).rows[0]!.g).toBe((BigInt(target.gross_pesewas) + 1n).toString());
  });

  it('reaches the daily exception report as PROJECTION_DRIFT', async () => {
    await documentWorker(api, database, clock).settle();
    const items = await admin().query<{ kind: string; source_kind: string; amount_pesewas: string }>("SELECT kind, source_kind, amount_pesewas::text FROM rpt.exception_item WHERE kind = 'PROJECTION_DRIFT'");
    expect(items.rows).toEqual([{ kind: 'PROJECTION_DRIFT', source_kind: 'rpt.sale_fact', amount_pesewas: '1' }]);
  });

  it("reports a stock line that no longer matches the movement ledger as it stood at the close, in quantity, and corrects nothing", async () => {
    await asSystem(() => facts().rebuild());
    const line = (await admin().query<{ location_id: string; product_ref: string; stock_unit_ref: string | null; on_hand_qty: string }>(
      'SELECT location_id, product_ref, stock_unit_ref, on_hand_qty::text FROM rpt.stock_position_fact WHERE as_of_date = $1 AND stock_unit_ref IS NULL ORDER BY location_id, product_ref LIMIT 1',
      [today],
    )).rows[0]!;
    await admin().query('UPDATE rpt.stock_position_fact SET on_hand_qty = on_hand_qty + 1 WHERE as_of_date = $1 AND location_id = $2 AND product_ref = $3 AND stock_unit_ref IS NULL', [today, line.location_id, line.product_ref]);
    const before = (await drifts()).length;
    const report = await asSystem(() => facts().compare(addDays(today, 1)));
    expect(report.sales.differences).toBe(0);
    expect(report.stock.differences).toBe(1);
    const event = (await drifts()).slice(before);
    expect(event).toHaveLength(1);
    const qty = (n: string) => (Number(n)).toFixed(3);
    expect(event[0]).toMatchObject({ projection: 'rpt.stock_position_fact', measure: 'QTY', differenceCount: 1, projectedTotal: qty(String(Number(line.on_hand_qty) + 1)), ofRecordTotal: qty(line.on_hand_qty) });
    expect(event[0]!.differences[0]!.key).toBe(`${line.location_id}|${line.product_ref}|`);
  });
});
