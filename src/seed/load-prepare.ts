import { randomUUID } from 'node:crypto';
import type { Clock } from '@hakorem/kernel';
import type { INestApplicationContext } from '@nestjs/common';
import type pg from 'pg';
import { AccessAdmin } from '../modules/iam';
import { GoodsReceipts } from '../modules/inv';
import { Registers } from '../modules/pos';
import { CLOCK, PG_POOL } from '../platform/platform.module';
import { firstSignIn } from './farm-iam';
import { SEED_SMOKE } from './farm-smoke';
import { SeedStaff } from './seed-staff';

/**
 * What a local load run needs on top of the seeded farm (docs/TEST_STRATEGY.md section 13.1, B13 continued 2, A-458),
 * at the test branch `TST` only, written through the same services the API runs:
 *
 * - the rate limits raised for the run, because every virtual user comes from one address (a setting row, as an
 *   operator would add it, never a code path that skips the limiter);
 * - the load clerks, each a Cashier and a Storekeeper at `TST` (who sell, and read stock and order lists), created by
 *   the Owner and signed in once to set the seeded password, as every seeded person is;
 * - one till per clerk on the `TST` shop floor, created by the smoke supervisor;
 * - produce harvested onto that shop floor, enough for the run.
 *
 * The devices and shifts are made by the k6 run itself, over HTTP, and its credentials live only in k6's memory.
 * `pnpm load:prepare` refuses production and staging; a record already there is left alone, so a second run adds only
 * stock that has been sold down.
 */
export const LOAD_RUN = {
  clerkEmail: (n: number) => `load.clerk.${String(n).padStart(2, '0')}@seed.hakoremfarms.invalid`,
  /** The seed's phone block, from +233200000201 (A-458). */
  clerkPhone: (n: number) => `+233200000${String(200 + n).padStart(3, '0')}`,
  tillCode: (n: number) => `L${String(n).padStart(2, '0')}`,
  /** Produce sold by the unit, untracked: what the counter-sale run sells, one at a time. */
  skus: ['PRD-0001', 'PRD-0002', 'PRD-0003', 'PRD-0004', 'PRD-0005', 'PRD-0006'],
  /** Received again when the shop floor holds less than `lowQty` of a product. */
  receiveQty: '5000.000',
  lowQty: 2_000,
  /** Value per unit received, in pesewas (within the produce bands of the reference catalogue). */
  unitCostPesewas: 500n,
  rateLimitKeys: ['rate_limit.auth.per_address_15m', 'rate_limit.console.per_account_1m', 'rate_limit.public.per_address_1m'],
  rateLimitValue: '1000000',
  rateLimitNote: 'Raised for a local load run (pnpm load:prepare, B13 continued 2)',
} as const;

const FIRST = ['Kofi', 'Ama', 'Kwame', 'Abena', 'Yaw', 'Esi', 'Kwabena', 'Efua', 'Kojo', 'Akosua'] as const;
const LAST = ['Mensah', 'Boateng', 'Owusu', 'Asante', 'Appiah'] as const;
const ROLE = { STOREKEEPER: '01900000-0000-7000-8000-000000000104', CASHIER: '01900000-0000-7000-8000-000000000105' } as const;
const SYSTEM_PRINCIPAL = '01900000-0000-7000-8000-000000000001';
const key = (...parts: string[]): string => `load:${parts.join(':')}`;

export interface LoadPreparation {
  readonly clerks: number;
  readonly records: number;
}

export async function prepareLoadRun(app: INestApplicationContext, options: { readonly clerks: number; readonly staffPassword: string }): Promise<LoadPreparation> {
  if (!Number.isInteger(options.clerks) || options.clerks < 1 || options.clerks > 99) throw new Error('a load run has 1 to 99 clerks');
  const pool = app.get<pg.Pool>(PG_POOL);
  const clock = app.get<Clock>(CLOCK);
  const one = async (sql: string, values: readonly unknown[]): Promise<string | null> => (await pool.query<{ id: string }>(sql, [...values])).rows[0]?.id ?? null;
  const branchId = await one('SELECT id FROM mdm.branch WHERE code = $1 AND is_test AND deleted_at IS NULL', [SEED_SMOKE.branchCode]);
  const shopId = branchId === null ? null : await one("SELECT id FROM mdm.location WHERE branch_id = $1 AND code = 'SHOP' AND deleted_at IS NULL", [branchId]);
  if (branchId === null || shopId === null) throw new Error('the load run needs the smoke suite corner of the seeded farm: run pnpm db:seed first');
  let records = 0;

  // The rate limits, raised from now on by a setting row of the operator's kind.
  for (const settingKey of LOAD_RUN.rateLimitKeys) {
    const raised = await one('SELECT id FROM platform.setting WHERE key = $1 AND value = $2 AND description = $3', [settingKey, LOAD_RUN.rateLimitValue, LOAD_RUN.rateLimitNote]);
    if (raised !== null) continue;
    await pool.query(
      `INSERT INTO platform.setting (id, key, value, value_type, valid_from, description, created_by, updated_by) VALUES ($1, $2, $3, 'INTEGER', $4, $5, $6, $6)`,
      [randomUUID(), settingKey, LOAD_RUN.rateLimitValue, new Date(clock.now().getTime() - 60_000), LOAD_RUN.rateLimitNote, SYSTEM_PRINCIPAL],
    );
    records += 1;
  }

  const admin = app.get(AccessAdmin);
  const registers = app.get(Registers);
  const staff = await SeedStaff.load(app);
  for (let n = 1; n <= options.clerks; n += 1) {
    const email = LOAD_RUN.clerkEmail(n);
    if ((await one("SELECT principal_id AS id FROM iam.user_account WHERE realm = 'STAFF' AND email = $1 AND deleted_at IS NULL", [email])) === null) {
      const displayName = `${FIRST[(n - 1) % FIRST.length]} ${LAST[Math.floor((n - 1) / FIRST.length) % LAST.length]} (LOAD)`;
      const created = await staff.as('owner', (owner) =>
        admin.createUser(
          owner,
          { displayName, email, phone: LOAD_RUN.clerkPhone(n), realm: 'STAFF', grants: [{ roleId: ROLE.CASHIER, branchId }, { roleId: ROLE.STOREKEEPER, branchId }] },
          key('clerk', email),
        ),
      );
      await firstSignIn(app, email, created.body.temporaryPassword, options.staffPassword);
      records += 2;
    }
    const code = LOAD_RUN.tillCode(n);
    if ((await one('SELECT id FROM pos.register WHERE branch_id = $1 AND code = $2', [branchId, code])) === null) {
      await staff.as('smokeSupervisor', (supervisor) => registers.create(supervisor, { branchId, locationId: shopId, code, name: `Load test till ${code} (SEED)` }, key('till', code)));
      records += 1;
    }
  }

  // Produce on the shop floor: received again whenever the run has sold it down.
  const receipts = app.get(GoodsReceipts);
  const lines: Array<{ productId: string; qtyReceived: string; valuePesewas: bigint }> = [];
  for (const sku of LOAD_RUN.skus) {
    const { rows } = await pool.query<{ id: string; on_hand: string }>(
      `SELECT p.id, coalesce((SELECT sum(sb.on_hand_qty) FROM inv.stock_balance sb WHERE sb.product_id = p.id AND sb.location_id = $2), 0)::text AS on_hand
         FROM mdm.product p WHERE p.sku = $1 AND p.deleted_at IS NULL`,
      [sku, shopId],
    );
    const product = rows[0];
    if (product === undefined) throw new Error(`the load run needs the product ${sku}`);
    if (Number(product.on_hand) < LOAD_RUN.lowQty) {
      lines.push({ productId: product.id, qtyReceived: LOAD_RUN.receiveQty, valuePesewas: LOAD_RUN.unitCostPesewas * BigInt(Number.parseInt(LOAD_RUN.receiveQty, 10)) });
    }
  }
  if (lines.length > 0) {
    const reference = `LOAD-HARVEST-${clock.now().toISOString()}`;
    await staff.as('smokeSupervisor', async (supervisor) => {
      const draft = await receipts.create(
        supervisor,
        { kind: 'HARVEST', locationId: shopId, deliveryNoteRef: reference, receivedAt: clock.now(), notes: 'SEED stock for a local load run', lines },
        key('receipt', reference),
      );
      await receipts.post(supervisor, draft.body.id, key('receipt', reference, 'post'));
    });
    records += 2;
  }
  return { clerks: options.clerks, records };
}
