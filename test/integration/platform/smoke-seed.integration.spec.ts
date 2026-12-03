import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SEED_SMOKE } from '../../../src/seed/farm-smoke';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The smoke suite's corner of the seeded farm (B13 continued 2, A-456, ADR-0116), loaded as `pnpm db:seed` loads it:
 * the Owner granted at the test branch by the System, the two smoke users granted there and nowhere else, the shop
 * floor, the till and a crate of cabbages, all at `TST`; Dodowa untouched; a second run writes nothing.
 */
let database: TestDatabase;
let api: TestApp;
const password = `Seed-${randomUUID()}`;
const admin = () => database.pool('admin');
const seed = (smoke: boolean) => runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: password }, { smoke }));
let dodowaStockBefore: string;

async function dodowaStock(): Promise<string> {
  const { rows } = await admin().query<{ q: string }>(
    "SELECT coalesce(sum(sb.on_hand_qty), 0)::text AS q FROM inv.stock_balance sb JOIN mdm.branch b ON b.id = sb.branch_id WHERE b.code = 'DDW'",
  );
  return rows[0]!.q;
}

beforeAll(async () => {
  database = await createTestDatabase();
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock: new ManualClock(testStartTime()) });
  await seed(false);
  dodowaStockBefore = await dodowaStock();
  expect(await seed(true)).toBeGreaterThan(0);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('the smoke suite at the test branch, seeded (B13 continued 2)', () => {
  it('grants the seeded Owner at the test branch as the System, and nobody else at Dodowa', async () => {
    const { rows } = await admin().query<{ email: string; role: string; branch: string; location: string | null; granted_by: string }>(
      `SELECT u.email, r.code AS role, b.code AS branch, g.location_id AS location, g.created_by AS granted_by
         FROM iam.role_grant g JOIN iam.role r ON r.id = g.role_id JOIN mdm.branch b ON b.id = g.branch_id
         JOIN iam.user_account u ON u.principal_id = g.principal_id
        WHERE b.code = 'TST' ORDER BY u.email, r.code`,
    );
    const owner = rows.find((row) => row.role === 'OWNER')!;
    expect(owner).toMatchObject({ email: 'kwabena.owusu@seed.hakoremfarms.invalid', granted_by: SYSTEM_PRINCIPAL, location: null });
    expect(rows.filter((row) => row.role !== 'OWNER').map((row) => [row.email, row.role])).toEqual([
      [SEED_SMOKE.cashier.email, 'CASHIER'],
      [SEED_SMOKE.supervisor.email, 'ACCOUNTANT'],
      [SEED_SMOKE.supervisor.email, 'MANAGER'],
    ]);
    const ownerPrincipal = (await admin().query<{ id: string }>("SELECT principal_id AS id FROM iam.user_account WHERE email = 'kwabena.owusu@seed.hakoremfarms.invalid'")).rows[0]!.id;
    expect(rows.filter((row) => row.role !== 'OWNER').every((row) => row.granted_by === ownerPrincipal)).toBe(true);
    const elsewhere = await admin().query(
      `SELECT 1 FROM iam.role_grant g JOIN iam.user_account u ON u.principal_id = g.principal_id JOIN mdm.branch b ON b.id = g.branch_id
        WHERE u.email = ANY($1) AND b.code <> 'TST'`,
      [[SEED_SMOKE.cashier.email, SEED_SMOKE.supervisor.email]],
    );
    expect(elsewhere.rowCount).toBe(0);
  });

  it('marks the smoke users as seed, each having changed the temporary password at first sign-in', async () => {
    const { rows } = await admin().query<{ email: string; phone: string | null; must_change_password: boolean }>(
      `SELECT u.email, u.phone_e164 AS phone, u.must_change_password FROM iam.user_account u WHERE u.email = ANY($1) ORDER BY u.email`,
      [[SEED_SMOKE.cashier.email, SEED_SMOKE.supervisor.email]],
    );
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.email).toMatch(/@seed\.hakoremfarms\.invalid$/);
      expect(row.must_change_password).toBe(false);
    }
  });

  it('opens the till SMK1 on the test branch shop floor with 48 cabbages there, and leaves Dodowa as it was', async () => {
    const till = await admin().query<{ location: string }>(
      "SELECT l.code AS location FROM pos.register r JOIN mdm.location l ON l.id = r.location_id JOIN mdm.branch b ON b.id = r.branch_id WHERE b.code = 'TST' AND r.code = $1",
      [SEED_SMOKE.till.code],
    );
    expect(till.rows).toEqual([{ location: 'SHOP' }]);
    const stock = await admin().query<{ q: string }>(
      `SELECT sb.on_hand_qty::text AS q FROM inv.stock_balance sb JOIN mdm.location l ON l.id = sb.location_id JOIN mdm.branch b ON b.id = l.branch_id
         JOIN mdm.product p ON p.id = sb.product_id WHERE b.code = 'TST' AND l.code = 'SHOP' AND p.sku = $1`,
      [SEED_SMOKE.stock.sku],
    );
    expect(stock.rows).toEqual([{ q: '48.000' }]);
    expect(await dodowaStock()).toBe(dodowaStockBefore);
  });

  it('writes nothing on a second run', async () => {
    expect(await seed(true)).toBe(0);
  });
});
