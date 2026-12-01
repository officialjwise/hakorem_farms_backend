import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { contractSchema } from '../../support/contract-schemas';
import { consoleGet, consolePatch, consolePost, createUser, enrolAndLogin, relaxRateLimits, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/** The scheduled reports (B12 continued 9) answer in the shapes of contract/openapi.yaml 2.56.0. */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let accountant: TestSession;
let accountantId: string;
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
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  branchId = (await database.pool('admin').query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  const user = await createUser(database, { name: 'Efua Sarpong', grants: [{ role: 'ACCOUNTANT', branchId }] });
  accountantId = user.principalId;
  accountant = await enrolAndLogin(api.server, user, () => clock.now());
});

afterAll(async () => {
  await api.close();
  await database.drop();
});

describe('the scheduled reports answer in the contract shapes', () => {
  it('creates, lists and pauses a schedule, and refuses a broken one in the error envelope', async () => {
    const created = await consolePost(api.server, accountant, '/v1/report-schedules').send({ reportCode: 'SALES_SUMMARY', branchId, parameters: { relativeDate: 'YESTERDAY' }, cron: '30 6 * * *', format: 'PDF', recipientIds: [accountantId] });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expectShape('ReportSchedule', created.body);
    const listed = await consoleGet(api.server, accountant, '/v1/report-schedules');
    expect(listed.status).toBe(200);
    expectShape('ReportSchedulePage', listed.body);
    const paused = await consolePatch(api.server, accountant, `/v1/report-schedules/${created.body.id as string}`).send({ version: 1, isActive: false });
    expect(paused.status, JSON.stringify(paused.body)).toBe(200);
    expectShape('ReportSchedule', paused.body);
    const broken = await consolePost(api.server, accountant, '/v1/report-schedules').send({ reportCode: 'SALES_SUMMARY', parameters: { relativeDate: 'TODAY' }, cron: '0 7 * * 1-5', format: 'PDF', recipientIds: [accountantId] });
    expect(broken.status).toBe(422);
    expectShape('Error', broken.body);
  });
});
