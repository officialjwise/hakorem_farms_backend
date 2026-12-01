import { randomUUID } from 'node:crypto';
import { halfUpDivide, ManualClock, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ReportExports } from '../../../src/modules/rpt/application/report-exports';
import { addDays } from '../../../src/modules/rpt/domain/dashboard';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { readXlsx } from '../../../src/platform/spreadsheet/xlsx';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { documentWorker } from '../../support/documents';
import { consoleGet, consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type RoleCode, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The egg reports (B12 continued 11, CR-060, ADR-0110, A-424 to A-427) on the seeded farm with its trading day, and six
 * big eggs broken in store: eggs sold tied to ORD's completed lines and their own invoice or receipt lines; the margin
 * per crate's cost tied to INV's sale issues and its breakage to INV's write-off; breakage by stage and reason tied to
 * the adjustment's movement; eggs on hand tied to getStockOnHand; each on screen and as PDF and XLSX by the worker; the
 * wrong roles refused. Eggs broken at picking, rejected at the door and received broken are tied in the specs that make
 * them (ord/pick-breakage, del/van-returns, inv/receipt-order-value).
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession;
let manager: TestSession;
let accountant: TestSession;
let storekeeper: TestSession;
const wrong = new Map<string, TestSession>();
let branchId: string;
let branchName: string;
let today: string;
let from: string;
let adjustmentId: string;
const admin = () => database.pool('admin');

type Row = Record<string, string | number | null>;
type Result = { columns: { key: string }[]; rows: Row[]; totals: Row | null };
const CODES = ['EGG_SALES_BY_SHOP', 'EGG_CRATE_MARGIN', 'EGG_BREAKAGE', 'EGG_STOCK_VALUATION'] as const;
const parametersOf = (code: (typeof CODES)[number]) => (code === 'EGG_STOCK_VALUATION' ? { to: today, branchId } : { from, to: today, branchId });
const run = (session: TestSession, code: string, body: object, key = randomUUID()) => consolePost(api.server, session, `/v1/reports/${code}/run`, key).send(body);
const screen = async (session: TestSession, code: (typeof CODES)[number]): Promise<Result> => {
  const response = await run(session, code, { parameters: parametersOf(code), format: 'SCREEN' });
  expect(response.status, `${code} ${JSON.stringify(response.body)}`).toBe(201);
  expect(response.body.rowCount).toBe(response.body.result.rows.length);
  return response.body.result as Result;
};
const exports = () => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ReportExports).run());
/** A completed order's egg lines at the branch in the period, as ORD holds them, with their BIL and INV figures. */
const soldLines = () =>
  admin().query<{ channel: string; uom: string; qty: string; eggs: string; net: string; tax: string; cost: string }>(
    `SELECT o.channel, l.uom, l.qty_fulfilled::text AS qty, mdm.uom_to_base(l.product_id, l.uom, l.qty_fulfilled)::text AS eggs,
            (SELECT COALESCE(sum(b.line_net_pesewas), 0) FROM bil.billing_document_line b JOIN bil.billing_document d ON d.id = b.billing_document_id
              WHERE b.order_line_ref = l.id AND d.status = 'ISSUED' AND d.kind IN ('INVOICE', 'RECEIPT'))::text AS net,
            (SELECT COALESCE(sum(t.amount_pesewas), 0) FROM bil.billing_document_line_tax t JOIN bil.billing_document_line b ON b.id = t.billing_document_line_id
              JOIN bil.billing_document d ON d.id = b.billing_document_id WHERE b.order_line_ref = l.id AND d.status = 'ISSUED' AND d.kind IN ('INVOICE', 'RECEIPT'))::text AS tax,
            (SELECT COALESCE(sum(CASE WHEN m.reverses_movement_id IS NULL THEN m.value_pesewas ELSE -m.value_pesewas END), 0) FROM inv.stock_movement m
              WHERE m.source_line_ref = l.id AND m.movement_type IN ('SALE_ISSUE', 'SALE_ISSUE_OFFLINE'))::text AS cost
       FROM ord.sales_order_line l JOIN ord.sales_order o ON o.id = l.sales_order_id JOIN mdm.product p ON p.id = l.product_id
      WHERE o.status = 'COMPLETED' AND o.branch_id = $1 AND p.base_uom = 'EGG'
        AND (o.completed_at AT TIME ZONE 'Africa/Accra')::date BETWEEN $2::date AND $3::date`,
    [branchId, from, today],
  );
const writeOff = () =>
  admin().query<{ qty: string; value: string }>("SELECT m.qty_base::text AS qty, m.value_pesewas::text AS value FROM inv.stock_movement m WHERE m.source_document_id = $1 AND m.movement_type = 'ADJUST_LOSS'", [adjustmentId]);

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true }));
  await documentWorker(api, database, clock).settle();
  today = toBusinessDate(clock.now());
  from = addDays(today, -30);
  ({ id: branchId, name: branchName } = (await admin().query<{ id: string; name: string }>("SELECT id, name FROM mdm.branch WHERE code = 'DDW'")).rows[0]!);
  const now = () => clock.now();
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }] }), now);
  manager = await enrolAndLogin(api.server, await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] }), now);
  accountant = await enrolAndLogin(api.server, await createUser(database, { name: 'Yaw Agyeman', grants: [{ role: 'ACCOUNTANT', branchId }] }), now);
  storekeeper = await login(api.server, await createUser(database, { name: 'Kwame Mensah', grants: [{ role: 'STOREKEEPER', branchId }] }));
  for (const role of ['STOREKEEPER', 'CASHIER', 'SALES', 'DRIVER', 'FARM_HAND'] as const satisfies readonly RoleCode[]) {
    wrong.set(role, await login(api.server, await createUser(database, { name: `Wrong ${role.toLowerCase()}`, grants: [{ role, branchId }] })));
  }
  // Six big eggs broken in store, written off at once under the write-off threshold.
  const ids = (await admin().query<{ shop: string; product: string; lot: string }>(
    `SELECT (SELECT id FROM mdm.location WHERE branch_id = $1 AND code = 'SHOP') AS shop, p.id AS product, u.id AS lot
       FROM mdm.product p JOIN inv.stock_unit u ON u.product_id = p.id WHERE p.sku = 'EGG-0003' AND u.tracking = 'LOT'`,
    [branchId],
  )).rows[0]!;
  const created = await consolePost(api.server, storekeeper, '/v1/stock-adjustments').send({
    locationId: ids.shop,
    reasonCode: 'BREAKAGE',
    lines: [{ productId: ids.product, stockUnitId: ids.lot, direction: 'LOSS', qty: '6.000' }],
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  adjustmentId = created.body.id as string;
  const submitted = await consolePost(api.server, storekeeper, `/v1/stock-adjustments/${adjustmentId}/submit`).send({});
  expect([submitted.status, submitted.body.status], JSON.stringify(submitted.body)).toEqual([200, 'POSTED']);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('the four egg reports are listed and refused to the roles without their permission', () => {
  it('lists each with its parameters and the three formats', async () => {
    const listed = await consoleGet(api.server, owner, '/v1/reports?limit=100');
    expect(listed.status).toBe(200);
    const definitions = new Map((listed.body.data as { code: string; parameters: { required?: string[]; properties: object }; formats: string[] }[]).map((d) => [d.code, d]));
    for (const code of CODES) {
      expect(definitions.get(code)?.formats, code).toEqual(['SCREEN', 'PDF', 'XLSX']);
      expect(Object.keys(definitions.get(code)!.parameters.properties).sort(), code).toEqual(code === 'EGG_STOCK_VALUATION' ? ['branchId', 'to'] : ['branchId', 'from', 'to']);
    }
  });

  it('refuses every other role each report, the Accountant the stock ones, and answers the Accountant the sales and the margin', async () => {
    for (const [role, session] of wrong) {
      for (const code of CODES) expect((await run(session, code, { parameters: parametersOf(code), format: 'SCREEN' })).status, `${role} ${code}`).toBe(403);
    }
    for (const code of ['EGG_BREAKAGE', 'EGG_STOCK_VALUATION'] as const) expect((await run(accountant, code, { parameters: parametersOf(code), format: 'SCREEN' })).status, code).toBe(403);
    for (const code of ['EGG_SALES_BY_SHOP', 'EGG_CRATE_MARGIN'] as const) expect((await run(accountant, code, { parameters: parametersOf(code), format: 'SCREEN' })).status, code).toBe(201);
  });

  it('reads the parameters strictly: stock as it stands today only, a period no longer than 92 days', async () => {
    const yesterday = await run(manager, 'EGG_STOCK_VALUATION', { parameters: { to: addDays(today, -1) }, format: 'SCREEN' });
    expect([yesterday.status, yesterday.body.error?.code]).toEqual([422, 'REPORT_PERIOD_INVALID']);
    const long = await run(manager, 'EGG_BREAKAGE', { parameters: { from: addDays(today, -92), to: today }, format: 'SCREEN' });
    expect([long.status, long.body.error?.code]).toEqual([422, 'REPORT_PERIOD_INVALID']);
    expect((await run(manager, 'EGG_SALES_BY_SHOP', { parameters: { from, to: today, asOf: today }, format: 'SCREEN' })).status).toBe(400);
  });
});

describe('each egg report is tied to its module of record', () => {
  it('states eggs sold by channel as ORD completed them, net and tax as their own invoice or receipt lines', async () => {
    const lines = (await soldLines()).rows;
    expect(lines.length).toBeGreaterThan(0);
    const result = await screen(manager, 'EGG_SALES_BY_SHOP');
    expect(result.columns.map((c) => c.key)).toEqual(['branch', 'channel', 'cratesSold', 'looseEggsSold', 'eggsSold', 'netSalesPesewas', 'taxPesewas']);
    const channels = [...new Set(lines.map((l) => l.channel))].sort();
    expect(result.rows).toEqual(
      channels.map((channel) => {
        const of = lines.filter((l) => l.channel === channel);
        const thousandths = (v: string) => BigInt(Math.round(Number(v) * 1000));
        const crates = of.filter((l) => l.uom === 'CRATE').reduce((s, l) => s + thousandths(l.qty), 0n);
        return {
          branch: branchName,
          channel,
          cratesSold: (Number(crates) / 1000).toFixed(3),
          looseEggsSold: of.filter((l) => l.uom !== 'CRATE').reduce((s, l) => s + Number(l.eggs), 0),
          eggsSold: of.reduce((s, l) => s + Number(l.eggs), 0),
          netSalesPesewas: of.reduce((s, l) => s + Number(l.net), 0),
          taxPesewas: of.reduce((s, l) => s + Number(l.tax), 0),
        };
      }),
    );
    expect(result.totals).toMatchObject({ eggsSold: lines.reduce((s, l) => s + Number(l.eggs), 0), netSalesPesewas: lines.reduce((s, l) => s + Number(l.net), 0) });
  });

  it('states the margin per crate from INV’s sale issues at cost, the eggs broken spread over the good crates, over the price', async () => {
    const lines = (await soldLines()).rows;
    const broken = (await writeOff()).rows;
    expect(broken).toHaveLength(1);
    const eggs = BigInt(lines.reduce((s, l) => s + Number(l.eggs), 0));
    const net = lines.reduce((s, l) => s + BigInt(l.net), 0n);
    const cost = lines.reduce((s, l) => s + BigInt(l.cost), 0n);
    const breakage = BigInt(broken[0]!.value);
    const crates = halfUpDivide(eggs * 1000n, 30n); // EGG-0003 holds 30 eggs a crate
    const price = halfUpDivide(net * 1000n, crates);
    const perCrateCost = halfUpDivide((cost + breakage) * 1000n, crates);
    const margin = price - perCrateCost;
    const result = await screen(owner, 'EGG_CRATE_MARGIN');
    expect(result.rows).toEqual([
      {
        branch: branchName,
        eggsSold: Number(eggs),
        cratesSold: (Number(crates) / 1000).toFixed(3),
        netSalesPesewas: Number(net),
        costOfSalesPesewas: Number(cost),
        breakagePesewas: Number(breakage),
        pricePerCratePesewas: Number(price),
        costPerCratePesewas: Number(perCrateCost),
        marginPerCratePesewas: Number(margin < 0n ? -margin : margin),
        marginIsNegative: margin < 0n ? 'Yes' : 'No',
        marginPercent: expect.stringMatching(/^\d+\.\d{2}$/),
      },
    ]);
    const hundredths = halfUpDivide((margin < 0n ? -margin : margin) * 10_000n, price);
    expect(result.rows[0]!['marginPercent']).toBe(`${hundredths / 100n}.${String(hundredths % 100n).padStart(2, '0')}`);
  });

  it('states eggs broken in store as INV wrote them off, at cost', async () => {
    const broken = (await writeOff()).rows[0]!;
    const result = await screen(manager, 'EGG_BREAKAGE');
    expect(result.columns.map((c) => c.key)).toEqual(['branch', 'stage', 'reasonCode', 'reason', 'eggs', 'crates', 'valueAtCostPesewas']);
    expect(result.rows).toContainEqual({ branch: branchName, stage: 'Broken in store', reasonCode: 'BREAKAGE', reason: 'Broken or cracked in store', eggs: 6, crates: '0.200', valueAtCostPesewas: Number(broken.value) });
    expect(result.totals).toMatchObject({ eggsWrittenOff: 6, valueAtCostPesewas: Number(broken.value) });
  });

  it('states eggs on hand at cost as getStockOnHand values them, in whole crates and loose eggs', async () => {
    const products = (await admin().query<{ id: string }>("SELECT id FROM mdm.product WHERE base_uom = 'EGG' ORDER BY sku")).rows;
    let value = 0;
    let eggs = 0;
    for (const product of products) {
      const inventory = await consoleGet(api.server, manager, `/v1/stock/on-hand?branchId=${branchId}&productId=${product.id}&limit=100`);
      expect(inventory.status, JSON.stringify(inventory.body)).toBe(200);
      value += inventory.body.totalValueAtCostPesewas as number;
      eggs += (inventory.body.data as { onHandQty: string }[]).reduce((s, l) => s + Number(l.onHandQty), 0);
    }
    const result = await screen(manager, 'EGG_STOCK_VALUATION');
    expect(result.columns.map((c) => c.key)).toEqual(['branch', 'location', 'product', 'crates', 'looseEggs', 'eggs', 'valueAtCostPesewas']);
    expect(eggs).toBeGreaterThan(0);
    expect(result.totals).toEqual({ crates: expect.any(Number), looseEggs: expect.any(Number), eggs, valueAtCostPesewas: value });
    for (const row of result.rows) expect((row['crates'] as number) * 30 + (row['looseEggs'] as number), String(row['product'])).toBe(row['eggs']);
  });
});

describe('each egg report as PDF and XLSX', () => {
  it('makes the same rows as the screen in the worker, for each of the four', async () => {
    for (const code of CODES) {
      const onScreen = await screen(owner, code);
      for (const format of ['PDF', 'XLSX'] as const) {
        const queued = await run(owner, code, { parameters: parametersOf(code), format });
        expect(queued.status, `${code} ${format} ${JSON.stringify(queued.body)}`).toBe(202);
        expect(await exports(), `${code} ${format}`).toEqual({ ready: 1, failed: 0 });
        const done = await consoleGet(api.server, owner, `/v1/report-runs/${queued.body.id as string}`);
        expect(done.body, `${code} ${format}`).toMatchObject({ status: 'READY', format, rowCount: onScreen.rows.length });
        const bytes = Buffer.from(await (await fetch(done.body.file.url as string)).arrayBuffer());
        if (format === 'PDF') expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
        else expect(readXlsx(bytes, 2_000).length).toBeGreaterThan(onScreen.rows.length);
      }
    }
  });
});
