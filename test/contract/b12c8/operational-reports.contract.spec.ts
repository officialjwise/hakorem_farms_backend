import { randomUUID } from 'node:crypto';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../../src/modules/rpt/domain/dashboard';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { contractSchema } from '../../support/contract-schemas';
import { documentWorker } from '../../support/documents';
import { consoleGet, consolePost, createUser, enrolAndLogin, relaxRateLimits, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/** The six operational reports (B12 continued 8) answer in the shapes of contract/openapi.yaml 2.55.0, in each example's columns. */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let manager: TestSession;

function expectShape(schema: string, body: unknown): void {
  const validate = contractSchema(schema);
  expect(validate(body), `${schema}: ${JSON.stringify(validate.errors)}`).toBe(true);
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true }));
  await documentWorker(api, database, clock).settle();
  const branchId = (await database.pool('admin').query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  manager = await enrolAndLogin(api.server, await createUser(database, { name: 'Abena Quaye', grants: [{ role: 'MANAGER', branchId }] }), () => clock.now());
});

afterAll(async () => {
  await api.close();
  await database.drop();
});

describe('the operational reports answer in the contract shapes', () => {
  it('lists them, and runs each on screen in its example’s columns', async () => {
    const definitions = await consoleGet(api.server, manager, '/v1/reports?limit=100');
    expect(definitions.status, JSON.stringify(definitions.body)).toBe(200);
    expectShape('ReportDefinitionPage', definitions.body);
    const today = toBusinessDate(clock.now());
    const columns: Record<string, string[]> = {
      STOCK_ON_HAND: ['location', 'product', 'qty', 'uom', 'valueAtCostPesewas'],
      AGEING_STOCK: ['lot', 'product', 'receivedOn', 'ageDays', 'qty', 'valueAtCostPesewas'],
      EXPIRING_LOTS: ['lot', 'product', 'location', 'expiresOn', 'daysToExpiry', 'qty', 'valueAtCostPesewas'],
      MORTALITY_RATE: ['pen', 'headKept', 'deaths', 'ratePerThousandHeadDays', 'lossPesewas'],
      FEED_CONVERSION: ['pen', 'batch', 'feedKg', 'gainKg', 'conversion'],
      DELIVERY_PERFORMANCE: ['driver', 'deliveries', 'onTime', 'onTimePercent'],
    };
    for (const [code, keys] of Object.entries(columns)) {
      const parameters = code === 'STOCK_ON_HAND' || code === 'AGEING_STOCK' ? {} : code === 'EXPIRING_LOTS' ? { from: today, to: addDays(today, 30) } : { from: addDays(today, -30), to: today };
      const response = await consolePost(api.server, manager, `/v1/reports/${code}/run`).send({ parameters, format: 'SCREEN' });
      expect(response.status, `${code} ${JSON.stringify(response.body)}`).toBe(201);
      expectShape('ReportRun', response.body);
      expectShape('TabularResult', response.body.result);
      expect((response.body.result.columns as { key: string }[]).map((c) => c.key), code).toEqual(keys);
    }
    const before = await consolePost(api.server, manager, '/v1/reports/STOCK_ON_HAND/run').send({ parameters: { to: addDays(today, -1) }, format: 'SCREEN' });
    expect(before.status).toBe(422);
    expectShape('Error', before.body);
  });
});
