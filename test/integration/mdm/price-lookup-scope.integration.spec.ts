import { randomUUID } from 'node:crypto';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PricingService } from '../../../src/modules/mdm';
import { ExceptionSweep } from '../../../src/modules/rpt';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { UnitOfWork } from '../../../src/platform/database/unit-of-work';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { consoleGet, consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type RoleCode, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * R16 closed (the owner's decision 3 of 2026-12-02, ADR-0115, abuse case 84): a price lookup answers only on a channel
 * the caller sells on at the branch, so it returns only the lists the caller's role may sell from. A cashier sees the
 * till's retail lists, a wholesale role the wholesale and quote lists, and a customer's contract list only on a lookup
 * that names that customer. A refused lookup is audited and reaches the daily exception report. Nothing sellable
 * changes: the selling modules price through `resolveIn`, which answers exactly as before.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
const ids = new Map<string, string>();
const sessions = new Map<string, TestSession>();
const principals = new Map<string, string>();

const admin = () => database.pool('admin');
const resolve = (who: string, body: object) => consolePost(api.server, sessions.get(who)!, '/v1/pricing/resolve').send(body);
const sweep = () => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ExceptionSweep).run());

/** A whole frozen chicken pack (BASE 1,900, WHOLESALE 10 % off, the WHOLESALE tier 12 % off, CATERERS-2026 1,700 per kg). */
const lookup = (channel: string, customer?: string, branch = 'DDW') => ({
  channel,
  branchId: ids.get(`branch:${branch}`),
  ...(customer === undefined ? {} : { customerId: ids.get(`customer:${customer}`) }),
  lines: [{ lineRef: '1', productId: ids.get('product:MEAT-0001'), quantity: '1.000', weightKg: '15.000' }],
});
const listOf = (body: { lines: { resolved: { priceList: { code: string } } | null }[] }) => body.lines[0]!.resolved?.priceList.code;

async function refusalsOf(who: string): Promise<{ reason: string; channel: string; selling: string }[]> {
  const { rows } = await admin().query<{ reason: string; channel: string; selling: string }>(
    `SELECT metadata->>'reason' AS reason, metadata->>'channel' AS channel, metadata->>'sellingPermission' AS selling
       FROM platform.audit_event
      WHERE action = 'AUTHORISATION_FAILURE' AND actor_id = $1 AND metadata->>'permission' = 'mdm.price.resolve'
      ORDER BY occurred_at, id`,
    [principals.get(who)],
  );
  return rows;
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  for (const row of (
    await admin().query<{ code: string; id: string }>(
      `SELECT 'branch:' || code AS code, id FROM mdm.branch
       UNION ALL SELECT 'location:' || b.code || ':' || l.code, l.id FROM mdm.location l JOIN mdm.branch b ON b.id = l.branch_id
       UNION ALL SELECT 'customer:' || customer_no, id FROM mdm.customer
       UNION ALL SELECT 'product:' || sku, id FROM mdm.product`,
    )
  ).rows) {
    ids.set(row.code, row.id);
  }
  const ddw = ids.get('branch:DDW')!;
  const people: ReadonlyArray<readonly [string, RoleCode, string, string | undefined, boolean]> = [
    ['owner', 'OWNER', ddw, undefined, true],
    ['manager', 'MANAGER', ddw, undefined, true],
    ['accountant', 'ACCOUNTANT', ddw, undefined, true],
    ['sales', 'SALES', ddw, undefined, false],
    ['cashier', 'CASHIER', ddw, ids.get('location:DDW:SHOP'), false],
    ['salesAtTest', 'SALES', ids.get('branch:TST')!, undefined, false],
    ['cashierAtTest', 'CASHIER', ids.get('branch:TST')!, undefined, false],
  ];
  for (const [who, role, branchId, locationId, totp] of people) {
    const user = await createUser(database, { name: `Price ${who}`, grants: [{ role, branchId, ...(locationId === undefined ? {} : { locationId }) }] });
    principals.set(who, user.principalId);
    sessions.set(who, totp ? await enrolAndLogin(api.server, user, () => clock.now()) : await login(api.server, user));
  }
});

afterAll(async () => {
  await api.close();
  await database.drop();
});

describe('a cashier sees the till\'s retail lists only', () => {
  it('prices at the counter from the base list, and with a counter tier customer from the counter\'s tier list', async () => {
    const retail = await resolve('cashier', lookup('POS'));
    expect(retail.status, JSON.stringify(retail.body)).toBe(200);
    expect(listOf(retail.body)).toBe('BASE');
    expect(retail.body.lines[0].resolved.listPricePesewas).toBe(1_900);
  });

  it('is refused the wholesale, online and quote channels, a wholesale customer\'s tier list and a contract customer\'s list off the till, each refusal audited', async () => {
    for (const [channel, customer] of [['WHOLESALE', undefined], ['WHOLESALE', 'C-00002'], ['WHOLESALE', 'C-00004'], ['ONLINE', undefined], ['QUOTE', 'C-00004']] as const) {
      const refused = await resolve('cashier', lookup(channel, customer));
      expect(refused.status, `${channel} ${customer ?? ''}`).toBe(403);
      expect(refused.body.error.code).toBe('FORBIDDEN');
      expect(JSON.stringify(refused.body)).not.toMatch(/listPricePesewas|WHOLESALE-|CATERERS/);
    }
    expect(await refusalsOf('cashier')).toEqual([
      { reason: 'NO_GRANT', channel: 'WHOLESALE', selling: 'ord.order.create' },
      { reason: 'NO_GRANT', channel: 'WHOLESALE', selling: 'ord.order.create' },
      { reason: 'NO_GRANT', channel: 'WHOLESALE', selling: 'ord.order.create' },
      { reason: 'NO_GRANT', channel: 'ONLINE', selling: 'ord.order.create' },
      { reason: 'NO_GRANT', channel: 'QUOTE', selling: 'quo.quote.create' },
    ]);
  });

  it('reads a contract customer\'s price at the till only when the lookup names that customer, as the counter sale would sell to them', async () => {
    const named = await resolve('cashier', lookup('POS', 'C-00004'));
    expect(named.status).toBe(200);
    expect(named.body.lines[0].resolved).toMatchObject({ priceList: { code: 'CATERERS-2026' }, listPricePesewas: 1_700 });
    expect(listOf((await resolve('cashier', lookup('POS', 'C-00001'))).body)).toBe('BASE');
  });

  it('is refused at a branch where it sells nothing, the refusal OUT_OF_SCOPE', async () => {
    const elsewhere = await resolve('cashierAtTest', lookup('POS'));
    expect(elsewhere.status).toBe(403);
    expect(await refusalsOf('cashierAtTest')).toEqual([{ reason: 'OUT_OF_SCOPE', channel: 'POS', selling: 'pos.sale.create' }]);
  });
});

describe('a wholesale role sees the wholesale and quote lists only', () => {
  it('prices wholesale from the channel list, a wholesale customer from its tier list and a contract customer from their own list', async () => {
    expect(listOf((await resolve('sales', lookup('WHOLESALE'))).body)).toBe('WHOLESALE');
    expect(listOf((await resolve('sales', lookup('WHOLESALE', 'C-00002'))).body)).toBe('WHL-WHOLESALE-TIER');
    expect((await resolve('sales', lookup('WHOLESALE', 'C-00004'))).body.lines[0].resolved).toMatchObject({ priceList: { code: 'CATERERS-2026' }, listPricePesewas: 1_700 });
    expect((await resolve('sales', lookup('QUOTE'))).status).toBe(200);
    expect((await resolve('sales', lookup('ONLINE'))).status).toBe(200);
  });

  it('is refused the till\'s channel, and wholesale at a branch it does not sell at, each audited', async () => {
    expect((await resolve('sales', lookup('POS'))).status).toBe(403);
    expect((await resolve('salesAtTest', lookup('WHOLESALE', 'C-00004'))).status).toBe(403);
    expect(await refusalsOf('sales')).toEqual([{ reason: 'NO_GRANT', channel: 'POS', selling: 'pos.sale.create' }]);
    expect(await refusalsOf('salesAtTest')).toEqual([{ reason: 'OUT_OF_SCOPE', channel: 'WHOLESALE', selling: 'ord.order.create' }]);
  });
});

describe('a role that sells nothing looks nothing up, and one that sells everywhere looks up everything', () => {
  it('refuses the Accountant on every channel, though the Accountant holds mdm.price.resolve', async () => {
    for (const channel of ['POS', 'WHOLESALE', 'ONLINE', 'QUOTE']) {
      expect((await resolve('accountant', lookup(channel))).status).toBe(403);
    }
    expect((await refusalsOf('accountant')).map((r) => r.channel)).toEqual(['POS', 'WHOLESALE', 'ONLINE', 'QUOTE']);
  });

  it('answers the Owner and the Manager on every channel', async () => {
    for (const who of ['owner', 'manager']) {
      for (const channel of ['POS', 'WHOLESALE', 'ONLINE', 'QUOTE']) {
        expect((await resolve(who, lookup(channel, 'C-00004'))).status, `${who} ${channel}`).toBe(200);
      }
    }
    expect(await refusalsOf('manager')).toEqual([]);
  });
});

describe('nothing sellable changes', () => {
  it('prices every channel through the selling modules\' door (resolveIn) exactly as the Manager\'s lookup answers, whoever is asking', async () => {
    for (const [channel, customer] of [['POS', undefined], ['POS', 'C-00004'], ['WHOLESALE', 'C-00002'], ['WHOLESALE', 'C-00004'], ['ONLINE', undefined], ['QUOTE', 'C-00003']] as const) {
      const body = lookup(channel, customer);
      const at = clock.now();
      const viaLookup = await resolve('manager', { ...body, at: at.toISOString() });
      const viaSelling = await api.app.get(UnitOfWork).run({ isolation: 'read committed' }, (tx) =>
        api.app.get(PricingService).resolveIn(tx, { channel, branchId: body.branchId!, ...(body.customerId === undefined ? {} : { customerId: body.customerId }), at, lines: body.lines as never }),
      );
      expect(JSON.parse(JSON.stringify(viaSelling)), `${channel} ${customer ?? ''}`).toEqual(viaLookup.body);
    }
  });
});

describe('abuse case 84 on the daily exception report', () => {
  it('raises every refused lookup as AUTHORISATION_FAILURE with abuse cases 8 and 84, the actor and the channel', async () => {
    await sweep();
    const report = await consoleGet(api.server, sessions.get('owner')!, `/v1/exceptions/daily-report?date=${toBusinessDate(clock.now())}`);
    expect(report.status, JSON.stringify(report.body)).toBe(200);
    const items = (report.body.items as { kind: string; abuseCases: number[]; actor: { id: string } | null; summary: string; details: { channel?: string } }[]).filter((i) => i.abuseCases.includes(84));
    const cashierItems = items.filter((i) => i.actor?.id === principals.get('cashier'));
    expect(cashierItems).toHaveLength(5);
    for (const item of cashierItems) {
      expect(item).toMatchObject({ kind: 'AUTHORISATION_FAILURE', abuseCases: [8, 84] });
      expect(item.summary).toMatch(/^A request needing mdm\.price\.resolve was refused \(NO_GRANT\) on channel (WHOLESALE|ONLINE|QUOTE)$/);
    }
    expect(items.filter((i) => i.actor?.id === principals.get('accountant')).map((i) => i.details.channel).sort()).toEqual(['ONLINE', 'POS', 'QUOTE', 'WHOLESALE']);
  });
});
