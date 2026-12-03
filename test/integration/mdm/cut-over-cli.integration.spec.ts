import { execFile } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { readXlsx } from '../../../src/platform/spreadsheet/xlsx';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { createUser, testStartTime } from '../../support/iam';
import { objectStoreEnvironment, startTestApp, TEST_SECRETS, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The cut-over tools as the administrator runs them (`pnpm cutover:templates`, `pnpm cutover:dry-run`; DATA_MIGRATION
 * sections 6 and 14, ADR-0120): the templates written into a folder, a folder's dry run printed with its exit code,
 * nothing written, and a person who is not an active staff member, or who may not apply the folder, refused.
 */
const run = promisify(execFile);
let database: TestDatabase;
let api: TestApp;
let ownerId: string;
let cashierId: string;
let folder: string;
const ROOT = resolve(__dirname, '../../..');

async function cutover(command: 'templates' | 'dry-run', args: readonly string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  const env = {
    PATH: process.env['PATH'] ?? '',
    NODE_ENV: 'test',
    APP_ENV: 'test',
    DATABASE_URL_APP: database.url('app'),
    DATABASE_URL_REPORT: database.url('report'),
    REDIS_URL: inject('redisUrl'),
    REDIS_KEY_PREFIX: `t${randomBytes(4).toString('hex')}:`,
    LOG_LEVEL: 'warn',
    ...TEST_SECRETS,
    ...objectStoreEnvironment(),
  };
  try {
    const { stdout, stderr } = await run(join(ROOT, 'node_modules/.bin/tsx'), ['src/cli/cut-over.ts', command, ...args], { cwd: ROOT, env, timeout: 120_000 });
    return { code: 0, stdout, stderr };
  } catch (error) {
    const failed = error as { code?: number; stdout?: string; stderr?: string };
    return { code: failed.code ?? -1, stdout: failed.stdout ?? '', stderr: failed.stderr ?? '' };
  }
}

const count = async (sql: string) => (await database.pool('admin').query<{ n: number }>(sql)).rows[0]!.n;

beforeAll(async () => {
  database = await createTestDatabase();
  api = await startTestApp(database, { clock: new ManualClock(testStartTime()) });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  const branchId = (await database.pool('admin').query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  ownerId = (await createUser(database, { name: 'Nana Ama Korsah', grants: [{ role: 'OWNER', branchId }] })).principalId;
  cashierId = (await createUser(database, { name: 'Kojo Mensah', grants: [{ role: 'CASHIER', branchId }] })).principalId;
  folder = mkdtempSync(join(tmpdir(), 'hk-cutover-'));
}, 180_000);

afterAll(async () => {
  if (folder !== undefined) rmSync(folder, { recursive: true, force: true });
  await api?.close();
  await database?.drop();
});

describe('the cut-over tools (ADR-0120)', () => {
  it('writes every template into a folder', async () => {
    const out = join(folder, 'templates');
    const result = await cutover('templates', ['--as', ownerId, '--out', out]);
    expect(result.code, result.stderr).toBe(0);
    expect(readdirSync(out).sort()).toEqual(['customers.xlsx', 'locations.xlsx', 'opening-stock.xlsx', 'price-list-entries.xlsx', 'products.xlsx', 'suppliers.xlsx']);
    expect(readXlsx(readFileSync(join(out, 'locations.xlsx')), 2)).toEqual([['branch', 'code', 'name', 'kind', 'parent', 'isSellable', 'tempClass', 'tempMinC', 'tempMaxC', 'capacityHead']]);
  }, 150_000);

  it('prints a valid folder, exits 0 and writes nothing; an invalid one exits 1 naming the row', async () => {
    const good = join(folder, 'good');
    const bad = join(folder, 'bad');
    for (const dir of [good, bad]) mkdirSync(dir);
    writeFileSync(join(good, 'locations.csv'), 'branch,code,name,kind\r\nDDW,STORE-9,Feed store,STORE');
    writeFileSync(join(good, 'opening-stock.csv'), 'branch,location,sku,qty,valuePesewas\r\nDDW,STORE-9,PRD-0004,6,120000');
    writeFileSync(join(bad, 'opening-stock.csv'), 'branch,location,sku,qty,valuePesewas\r\nDDW,STORE-8,PRD-0004,6,120000');
    const locations = await count('SELECT count(*)::int AS n FROM mdm.location');
    const valid = await cutover('dry-run', ['--as', ownerId, '--folder', good]);
    expect(valid.code, valid.stderr).toBe(0);
    expect(valid.stdout).toBe(
      'VALID locations.csv (LOCATION): 1 rows, 1 to create, 0 to change\nVALID opening-stock.csv (OPENING_STOCK): 1 rows, 1 to create, 0 to change\nThe folder is valid. Nothing was written.\n',
    );
    const invalid = await cutover('dry-run', ['--as', ownerId, '--folder', bad]);
    expect(invalid.code).toBe(1);
    expect(invalid.stdout).toContain('INVALID opening-stock.csv (OPENING_STOCK): 1 rows, 1 to create, 0 to change\n  row 2, location: No location STORE-8 at DDW\nThe folder is NOT valid.');
    expect(await count('SELECT count(*)::int AS n FROM mdm.location')).toBe(locations);
  }, 300_000);

  it('refuses a person who is not an active staff member, and one who may not apply the folder', async () => {
    const stranger = await cutover('dry-run', ['--as', randomUUID(), '--folder', join(folder, 'good')]);
    expect([stranger.code, stranger.stderr]).toEqual([1, expect.stringContaining('is not an active staff member')]);
    const cashier = await cutover('dry-run', ['--as', cashierId, '--folder', join(folder, 'good')]);
    expect(cashier.code, JSON.stringify(cashier)).toBe(1);
    expect(cashier.stderr).toBe('cutover: mdm.import.create refused: NO_GRANT\n');
    // The refusal is logged as every refusal is (and audited for the exception report); no file is reported on.
    expect(cashier.stdout).toContain('"msg":"authorisation refused"');
    expect(cashier.stdout).not.toContain('VALID');
  }, 300_000);
});
