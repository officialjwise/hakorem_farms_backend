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

/** The VAT return, the statement and exception exports and the owner dashboard's exceptions (B12 continued 10) answer in the shapes of contract/openapi.yaml 2.57.0. */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession;
let branchId: string;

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
  branchId = (await database.pool('admin').query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }] }), () => clock.now());
});

afterAll(async () => {
  await api.close();
  await database.drop();
});

describe('the B12 continued 10 reports answer in the contract shapes', () => {
  it('lists the five with their formats, answers the VAT return on screen in its example’s columns and queues each export', async () => {
    const definitions = await consoleGet(api.server, owner, '/v1/reports?limit=100');
    expectShape('ReportDefinitionPage', definitions.body);
    const today = toBusinessDate(clock.now());
    const vat = await consolePost(api.server, owner, '/v1/reports/VAT_RETURN/run').send({ parameters: { from: addDays(today, -30), to: today }, format: 'SCREEN' });
    expect(vat.status, JSON.stringify(vat.body)).toBe(201);
    expectShape('ReportRun', vat.body);
    expectShape('TabularResult', vat.body.result);
    expect((vat.body.result.columns as { key: string }[]).map((c) => c.key)).toEqual([
      'levy',
      'levyName',
      'ratePercent',
      'taxableBasePesewas',
      'creditedBasePesewas',
      'outputTaxPesewas',
      'outputCreditedPesewas',
      'inputTaxPesewas',
      'inputReversedPesewas',
      'netDuePesewas',
      'netDueDirection',
    ]);
    const parameters: Record<string, object> = {
      PROFIT_AND_LOSS: { from: addDays(today, -30), to: today },
      BALANCE_SHEET: { asOf: today },
      TRIAL_BALANCE: { from: addDays(today, -30), to: today },
      DAILY_EXCEPTIONS: { date: today },
    };
    for (const [code, values] of Object.entries(parameters)) {
      const queued = await consolePost(api.server, owner, `/v1/reports/${code}/run`).send({ parameters: values, format: 'PDF' });
      expect(queued.status, `${code} ${JSON.stringify(queued.body)}`).toBe(202);
      expectShape('ReportRun', queued.body);
      const screen = await consolePost(api.server, owner, `/v1/reports/${code}/run`).send({ parameters: values, format: 'SCREEN' });
      expect(screen.status, code).toBe(400);
      expectShape('Error', screen.body);
    }
  });

  it('answers the owner dashboard with its alerts and exception count, nothing pending', async () => {
    const response = await consoleGet(api.server, owner, '/v1/dashboard/owner');
    expect(response.status).toBe(200);
    expectShape('OwnerDashboard', response.body);
    expect(response.body.pendingFigures).toEqual([]);
    expect(typeof response.body.exceptionsToday).toBe('number');
  });
});
