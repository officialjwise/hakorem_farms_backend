import { randomUUID } from 'node:crypto';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { contractSchema } from '../../support/contract-schemas';
import { consoleGet, consolePost, createUser, enrolAndLogin, relaxRateLimits, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/** The accounting export answers in the contract's shapes (FR-API-012, ADR-0114, 2.62.0), its refusals in the error envelope. */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession;

function expectShape(schema: string, body: unknown): void {
  const validate = contractSchema(schema);
  expect(validate(body), `${schema}: ${JSON.stringify(validate.errors)}`).toBe(true);
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  const branchId = (await database.pool('admin').query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Kofi Agyeman', grants: [{ role: 'OWNER', branchId }] }), () => clock.now());
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('accounting exports in the contract shapes', () => {
  it('answers AccountingExport and AccountingExportPage, and the refusals in the error envelope', async () => {
    const today = toBusinessDate(clock.now());
    const periods = (
      await database.pool('admin').query<{ id: string; ended: boolean }>(
        `SELECT id, end_date < $1::date AS ended FROM fin.accounting_period
          WHERE status = 'OPEN' AND NOT EXISTS (SELECT 1 FROM fin.journal_entry e WHERE e.period_id = accounting_period.id)
          ORDER BY end_date DESC`,
        [today],
      )
    ).rows;
    const open = periods.find((p) => !p.ended)!;
    const refused = await consolePost(api.server, owner, '/v1/accounting-exports').send({ periodId: open.id, format: 'CSV_GENERIC_JOURNAL' });
    expect(refused.status).toBe(422);
    expectShape('Error', refused.body);
    const empty = periods.find((p) => p.ended)!;
    expect((await consolePost(api.server, owner, `/v1/finance/periods/${empty.id}/lock`).send({})).status).toBe(200);
    const created = await consolePost(api.server, owner, '/v1/accounting-exports').send({ periodId: empty.id, format: 'CSV_GENERIC_JOURNAL' });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body.entriesCount).toBe(0);
    expectShape('AccountingExport', created.body);
    expectShape('AccountingExportPage', (await consoleGet(api.server, owner, '/v1/accounting-exports')).body);
  });
});
