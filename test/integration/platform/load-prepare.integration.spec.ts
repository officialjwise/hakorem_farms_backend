import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LOAD_RUN, prepareLoadRun } from '../../../src/seed/load-prepare';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { testStartTime } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * `pnpm load:prepare` (B13 continued 2, A-458): the load clerks, their tills and the produce, at the test branch only,
 * through the services; the rate limits raised by setting rows; a second run writes nothing.
 */
let database: TestDatabase;
let api: TestApp;
const password = `Seed-${randomUUID()}`;
const admin = () => database.pool('admin');

beforeAll(async () => {
  database = await createTestDatabase();
  api = await startTestApp(database, { clock: new ManualClock(testStartTime()) });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: password }, { smoke: true }));
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('the load run preparation (B13 continued 2)', () => {
  it('refuses a clerk count outside 1 to 99', async () => {
    await expect(prepareLoadRun(api.app, { clerks: 0, staffPassword: password })).rejects.toThrow(/1 to 99/);
    await expect(prepareLoadRun(api.app, { clerks: 100, staffPassword: password })).rejects.toThrow(/1 to 99/);
  });

  it('creates the clerks, each a Cashier and a Storekeeper at the test branch only, granted by the Owner, with a till each and produce on the shop floor', async () => {
    const result = await prepareLoadRun(api.app, { clerks: 2, staffPassword: password });
    expect(result.records).toBe(3 + 2 * 2 + 2 + 2);
    const grants = await admin().query<{ email: string; role: string; branch: string; owner: boolean }>(
      `SELECT u.email, r.code AS role, b.code AS branch, g.created_by = (SELECT principal_id FROM iam.user_account WHERE email = 'kwabena.owusu@seed.hakoremfarms.invalid') AS owner
         FROM iam.role_grant g JOIN iam.role r ON r.id = g.role_id JOIN mdm.branch b ON b.id = g.branch_id JOIN iam.user_account u ON u.principal_id = g.principal_id
        WHERE u.email LIKE 'load.clerk.%' ORDER BY u.email, r.code`,
    );
    expect(grants.rows).toEqual([
      { email: LOAD_RUN.clerkEmail(1), role: 'CASHIER', branch: 'TST', owner: true },
      { email: LOAD_RUN.clerkEmail(1), role: 'STOREKEEPER', branch: 'TST', owner: true },
      { email: LOAD_RUN.clerkEmail(2), role: 'CASHIER', branch: 'TST', owner: true },
      { email: LOAD_RUN.clerkEmail(2), role: 'STOREKEEPER', branch: 'TST', owner: true },
    ]);
    const tills = await admin().query<{ code: string }>("SELECT r.code FROM pos.register r JOIN mdm.branch b ON b.id = r.branch_id WHERE b.code = 'TST' AND r.code LIKE 'L%' ORDER BY r.code");
    expect(tills.rows.map((row) => row.code)).toEqual(['L01', 'L02']);
    const stock = await admin().query<{ sku: string; q: string }>(
      `SELECT p.sku, sb.on_hand_qty::text AS q FROM inv.stock_balance sb JOIN mdm.location l ON l.id = sb.location_id JOIN mdm.branch b ON b.id = l.branch_id
         JOIN mdm.product p ON p.id = sb.product_id WHERE b.code = 'TST' AND l.code = 'SHOP' AND p.sku = ANY($1) ORDER BY p.sku`,
      [[...LOAD_RUN.skus]],
    );
    expect(stock.rows.map((row) => row.sku)).toEqual([...LOAD_RUN.skus]);
    expect(stock.rows.every((row) => Number(row.q) >= 5000)).toBe(true);
    const limits = await admin().query<{ key: string }>('SELECT key FROM platform.setting WHERE description = $1 ORDER BY key', [LOAD_RUN.rateLimitNote]);
    expect(limits.rows.map((row) => row.key)).toEqual([...LOAD_RUN.rateLimitKeys].sort());
  });

  it('writes nothing on a second run', async () => {
    expect((await prepareLoadRun(api.app, { clerks: 2, staffPassword: password })).records).toBe(0);
  });
});
