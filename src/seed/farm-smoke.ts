import { randomUUID } from 'node:crypto';
import type { INestApplicationContext } from '@nestjs/common';
import type pg from 'pg';
import { AccessAdmin } from '../modules/iam';
import { GoodsReceipts } from '../modules/inv';
import { LocationsAdmin } from '../modules/mdm';
import { Registers } from '../modules/pos';
import { runWithRequestContext, type Actor } from '../platform/context/request-context';
import { PG_POOL } from '../platform/platform.module';
import { firstSignIn } from './farm-iam';
import type { SeedCalendar } from './seed-calendar';
import { SEED_STAFF, SEED_USER_AGENT, SeedStaff } from './seed-staff';
import type { ServiceSeedUnit } from './seed-unit';

/**
 * The smoke suite's corner of the seeded farm (B13 continued 2, A-110, A-456, ADR-0116), at the test branch `TST` only:
 * the System grants the seeded Owner there (`bootstrapTestBranchOwner`, the only way anyone can be granted at a new
 * branch), the Owner creates the smoke supervisor (a Manager and the Accountant at `TST`) and the smoke cashier (a Cashier at `TST`), the supervisor creates the shop floor and its till `SMK1` and receives a crate of cabbages there, harvested.
 * The smoke suite sells one cabbage and voids it through the approval flow on every run, so the stock comes back each
 * time. Nothing here is at Dodowa. Each person signs in once with a temporary password and sets the seeded password,
 * as every seeded person does; the supervisor's authenticator is enrolled by `scripts/smoke/prepare-local.ts` over HTTP,
 * never here, so the seed holds no second-factor secret. A record already there is left alone.
 */
export const SEED_SMOKE = {
  branchCode: 'TST',
  /** A Manager and the Accountant at the test branch only. */
  supervisor: { name: 'Kojo Addo', email: SEED_STAFF.smokeSupervisor, phone: '+233200000131' },
  cashier: { name: 'Abena Ofori', email: SEED_STAFF.smokeCashier, phone: '+233200000132' },
  locations: [
    { code: 'SITE', name: 'Smoke test site (SEED)', kind: 'SITE' },
    { code: 'SHOP', name: 'Smoke test shop floor (SEED)', kind: 'SHOP_FLOOR', isSellable: true },
  ],
  till: { code: 'SMK1', name: 'Smoke test till (SEED)' },
  /** Cabbage, per head: what the smoke sale sells, one head a run, given back by its void. */
  stock: { deliveryNoteRef: 'SEED-SMOKE-HARVEST', sku: 'PRD-0002', qty: '48.000', valuePesewas: 24_000n },
} as const;

const SYSTEM_PRINCIPAL = '01900000-0000-7000-8000-000000000001';
const ROLE = { MANAGER: '01900000-0000-7000-8000-000000000102', ACCOUNTANT: '01900000-0000-7000-8000-000000000103', CASHIER: '01900000-0000-7000-8000-000000000105' } as const;
const key = (...parts: string[]): string => `seed:smoke:${parts.join(':')}`;

async function one(pool: pg.Pool, sql: string, values: readonly unknown[], what: string): Promise<string | null> {
  const row = (await pool.query<{ id: string }>(sql, [...values])).rows[0];
  if (row === undefined && what !== '') throw new Error(`the smoke seed needs ${what}, which an earlier seed unit creates; run the seed units in order`);
  return row?.id ?? null;
}

const principalOf = (pool: pg.Pool, email: string) =>
  one(pool, "SELECT principal_id AS id FROM iam.user_account WHERE realm = 'STAFF' AND email = $1 AND deleted_at IS NULL", [email], '');

export function farmSeedSmoke(staffPassword: string | undefined, calendarOf: (app: INestApplicationContext) => SeedCalendar): ServiceSeedUnit {
  return {
    kind: 'SERVICE',
    name: 'smoke-services',
    async run(app: INestApplicationContext) {
      if (staffPassword === undefined || staffPassword.length < 12) {
        throw new Error('SEED_STAFF_PASSWORD must be set (pnpm run setup generates it into .env) and at least 12 characters');
      }
      const pool = app.get<pg.Pool>(PG_POOL);
      const admin = app.get(AccessAdmin);
      const calendar = calendarOf(app);
      const branchId = (await one(pool, 'SELECT id FROM mdm.branch WHERE code = $1 AND is_test AND deleted_at IS NULL', [SEED_SMOKE.branchCode], 'the test branch TST'))!;
      const ownerId = (await principalOf(pool, SEED_STAFF.owner)) ?? '';
      if (ownerId === '') throw new Error('the smoke seed needs the seeded Owner, which the iam-services seed unit creates');
      let records = 0;

      // The System grants the Owner at the test branch (ADR-0116); a second run answers the grant already there.
      const system: Actor = { principalId: SYSTEM_PRINCIPAL, kind: 'SYSTEM', displayName: 'System', realm: null, sessionId: null, steppedUpAt: null };
      const bootstrap = await runWithRequestContext({ correlationId: randomUUID(), ip: null, userAgent: SEED_USER_AGENT, actor: system }, () =>
        admin.bootstrapTestBranchOwner(system, { principalId: ownerId, branchId }),
      );
      if (bootstrap.created) records += 1;

      // The supervisor, a Manager at the test branch (who approves the void and signs the shift off) and its Accountant
  // (who reads the trial balance: only the Owner and the Accountant hold `fin.report.read`), created by the Owner.
      let staff = await SeedStaff.load(app);
      if ((await principalOf(pool, SEED_SMOKE.supervisor.email)) === null) {
        const { name, email, phone } = SEED_SMOKE.supervisor;
        const created = await staff.as('owner', (owner) =>
          admin.createUser(owner, { displayName: name, email, phone, realm: 'STAFF', grants: [{ roleId: ROLE.MANAGER, branchId }, { roleId: ROLE.ACCOUNTANT, branchId }] }, key('user', email)),
        );
        await firstSignIn(app, email, created.body.temporaryPassword, staffPassword);
        records += 2;
        staff = await SeedStaff.load(app);
      }

      // The test branch's site and shop floor, made by the supervisor.
      const locations = app.get(LocationsAdmin);
      let siteId = await one(pool, 'SELECT id FROM mdm.location WHERE branch_id = $1 AND code = $2 AND deleted_at IS NULL', [branchId, 'SITE'], '');
      let shopId = await one(pool, 'SELECT id FROM mdm.location WHERE branch_id = $1 AND code = $2 AND deleted_at IS NULL', [branchId, 'SHOP'], '');
      if (siteId === null) {
        siteId = (await staff.as('smokeSupervisor', (supervisor) => locations.createLocation(supervisor, { branchId, ...SEED_SMOKE.locations[0] }, key('location', 'SITE')))).body.id;
        records += 1;
      }
      if (shopId === null) {
        shopId = (
          await staff.as('smokeSupervisor', (supervisor) => locations.createLocation(supervisor, { branchId, parentId: siteId!, ...SEED_SMOKE.locations[1] }, key('location', 'SHOP')))
        ).body.id;
        records += 1;
      }

      // The cashier, a Cashier at the test branch, created by the Owner. Branch-wide, not at the shop floor: ORD judges a
      // void request at the branch, which a grant at one location does not cover (BL-142).
      if ((await principalOf(pool, SEED_SMOKE.cashier.email)) === null) {
        const { name, email, phone } = SEED_SMOKE.cashier;
        const created = await staff.as('owner', (owner) =>
          admin.createUser(owner, { displayName: name, email, phone, realm: 'STAFF', grants: [{ roleId: ROLE.CASHIER, branchId }] }, key('user', email)),
        );
        await firstSignIn(app, email, created.body.temporaryPassword, staffPassword);
        records += 2;
      }

      // The till the smoke sale is rung on.
      const tillId = await one(pool, 'SELECT id FROM pos.register WHERE branch_id = $1 AND code = $2', [branchId, SEED_SMOKE.till.code], '');
      if (tillId === null) {
        await staff.as('smokeSupervisor', (supervisor) =>
          app.get(Registers).create(supervisor, { branchId, locationId: shopId!, code: SEED_SMOKE.till.code, name: SEED_SMOKE.till.name }, key('till', SEED_SMOKE.till.code)),
        );
        records += 1;
      }

      // A crate of cabbages harvested onto the shop floor: the stock the smoke sale sells and its void gives back.
      const received = await one(pool, 'SELECT id FROM inv.goods_receipt WHERE delivery_note_ref = $1', [SEED_SMOKE.stock.deliveryNoteRef], '');
      if (received === null) {
        const productId = (await one(pool, 'SELECT id FROM mdm.product WHERE sku = $1 AND deleted_at IS NULL', [SEED_SMOKE.stock.sku], `the product ${SEED_SMOKE.stock.sku}`))!;
        const receipts = app.get(GoodsReceipts);
        await staff.as('smokeSupervisor', async (supervisor) => {
          const draft = await receipts.create(
            supervisor,
            {
              kind: 'HARVEST',
              locationId: shopId!,
              deliveryNoteRef: SEED_SMOKE.stock.deliveryNoteRef,
              receivedAt: calendar.stockReceivedAt,
              notes: 'SEED stock for the smoke suite',
              lines: [{ productId, qtyReceived: SEED_SMOKE.stock.qty, valuePesewas: SEED_SMOKE.stock.valuePesewas }],
            },
            key('receipt', SEED_SMOKE.stock.deliveryNoteRef),
          );
          await receipts.post(supervisor, draft.body.id, key('receipt', SEED_SMOKE.stock.deliveryNoteRef, 'post'));
        });
        records += 2;
      }
      return { records };
    },
  };
}
