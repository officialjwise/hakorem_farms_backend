import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ReportExports } from '../../../src/modules/rpt';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedCalendar } from '../../../src/seed/seed-calendar';
import { seedUnits } from '../../../src/seed/seed-units';
import { contractSchema } from '../../support/contract-schemas';
import { documentWorker } from '../../support/documents';
import { consoleGet, consolePost, createUser, enrolAndLogin, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/** RPT's reports (B12 continued 7) answer in the shapes of contract/openapi.yaml 2.54.0, over the seeded trading day. */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let manager: TestSession;
let period: { from: string; to: string };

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
  const calendar = seedCalendar(clock.now());
  period = { from: calendar.stockReceivedOn, to: calendar.today };
  manager = await enrolAndLogin(api.server, await createUser(database, { name: 'Abena Quaye', grants: [{ role: 'MANAGER', branchId }] }), () => clock.now());
});

afterAll(async () => {
  await api.close();
  await database.drop();
});

describe('the reports answer in the contract shapes', () => {
  it('the definitions, every report on screen, an export queued and ready, and the run list', async () => {
    const definitions = await consoleGet(api.server, manager, '/v1/reports');
    expect(definitions.status, JSON.stringify(definitions.body)).toBe(200);
    expectShape('ReportDefinitionPage', definitions.body);
    for (const code of ['SALES_SUMMARY', 'SALES_BY_CASHIER', 'PURCHASES', 'CUSTOMER_LIST']) {
      const response = await consolePost(api.server, manager, `/v1/reports/${code}/run`).send({ parameters: code === 'CUSTOMER_LIST' ? {} : period, format: 'SCREEN' });
      expect(response.status, JSON.stringify(response.body)).toBe(201);
      expectShape('ReportRun', response.body);
      expectShape('TabularResult', response.body.result);
    }
    const queued = await consolePost(api.server, manager, '/v1/reports/PURCHASES/run').send({ parameters: period, format: 'PDF' });
    expect(queued.status, JSON.stringify(queued.body)).toBe(202);
    expectShape('ReportRun', queued.body);
    expectShape('ReportRun', (await consoleGet(api.server, manager, `/v1/report-runs/${queued.body.id as string}`)).body);
    await runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ReportExports).run());
    const ready = await consoleGet(api.server, manager, `/v1/report-runs/${queued.body.id as string}`);
    expect(ready.body.status).toBe('READY');
    expectShape('ReportRun', ready.body);
    expectShape('SignedUrl', ready.body.file);
    const runs = await consoleGet(api.server, manager, '/v1/report-runs?limit=3&reportCode=PURCHASES');
    expect(runs.status, JSON.stringify(runs.body)).toBe(200);
    expectShape('ReportRunPage', runs.body);
    const refused = await consolePost(api.server, manager, '/v1/reports/SALES_SUMMARY/run').send({ parameters: { from: period.to, to: period.from }, format: 'SCREEN' });
    expect(refused.status).toBe(422);
    expectShape('Error', refused.body);
  });
});
