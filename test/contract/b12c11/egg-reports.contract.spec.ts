import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import { parse } from 'yaml';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../../src/modules/rpt/domain/dashboard';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { contractSchema } from '../../support/contract-schemas';
import { documentWorker } from '../../support/documents';
import { consoleGet, consolePost, createUser, enrolAndLogin, relaxRateLimits, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/** The four egg reports (B12 continued 11, CR-060) answer in the shapes of contract/openapi.yaml 2.58.0, in their named examples' columns. */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession;

const CODES = ['EGG_SALES_BY_SHOP', 'EGG_CRATE_MARGIN', 'EGG_BREAKAGE', 'EGG_STOCK_VALUATION'] as const;

function expectShape(schema: string, body: unknown): void {
  const validate = contractSchema(schema);
  expect(validate(body), `${schema}: ${JSON.stringify(validate.errors)}`).toBe(true);
}

/** The column keys of the named example of `runReport`'s 201 for a code. */
function exampleColumns(code: string): string[] {
  const contract = parse(readFileSync('contract/openapi.yaml', 'utf8')) as { paths: Record<string, Record<string, { operationId?: string; responses: Record<string, { content: Record<string, { examples: Record<string, { value: { result: { columns: { key: string }[] } } }> }> }> }>> };
  const operation = Object.values(contract.paths).flatMap((path) => Object.values(path)).find((o) => o.operationId === 'runReport')!;
  return operation.responses['201']!.content['application/json']!.examples[code]!.value.result.columns.map((c) => c.key);
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true }));
  await documentWorker(api, database, clock).settle();
  const branchId = (await database.pool('admin').query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }] }), () => clock.now());
});

afterAll(async () => {
  await api.close();
  await database.drop();
});

describe('the B12 continued 11 egg reports answer in the contract shapes', () => {
  it('lists the four and answers each on screen in its named example’s columns, and queues each export', async () => {
    const definitions = await consoleGet(api.server, owner, '/v1/reports?limit=100');
    expectShape('ReportDefinitionPage', definitions.body);
    expect((definitions.body.data as { code: string }[]).map((d) => d.code)).toEqual(expect.arrayContaining([...CODES]));
    const today = toBusinessDate(clock.now());
    for (const code of CODES) {
      const parameters = code === 'EGG_STOCK_VALUATION' ? { to: today } : { from: addDays(today, -30), to: today };
      const screen = await consolePost(api.server, owner, `/v1/reports/${code}/run`).send({ parameters, format: 'SCREEN' });
      expect(screen.status, `${code} ${JSON.stringify(screen.body)}`).toBe(201);
      expectShape('ReportRun', screen.body);
      expectShape('TabularResult', screen.body.result);
      expect((screen.body.result.columns as { key: string }[]).map((c) => c.key), code).toEqual(exampleColumns(code));
      const queued = await consolePost(api.server, owner, `/v1/reports/${code}/run`).send({ parameters, format: 'XLSX' });
      expect(queued.status, code).toBe(202);
      expectShape('ReportRun', queued.body);
    }
  });
});
