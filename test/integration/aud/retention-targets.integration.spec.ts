import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Retention } from '../../../src/modules/aud';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { PersonalDataRegistry } from '../../../src/platform/privacy/personal-data';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { dailyReport } from '../../support/daily-report';
import { consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The retention targets of BL-150 (ADR-0122, DATA_CLASSIFICATION DC-20, DC-23, DC-26, DC-27, DC-29, L-3): each owning
 * module registers its own, the daily job runs them on the application clock, and each run is one `aud.retention_run`
 * row and, when it changed anything, a DATA_PROTECTION item on the daily exception report (abuse case 90). A customer
 * is anonymised only when no module holding their business answers for them; nothing financial, stock, audit or
 * document is deleted or rewritten. The two guard changes the parent session approved (migrations 0421 and 0422) let a
 * message's body and a revoked session's network details go to NULL and nowhere else.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let homeBranchId: string;
let tierId: string;
let productId: string;
let owner: TestSession;
const admin = () => database.pool('admin');
const app = () => database.pool('app');
const MONTH = 30 * 86_400_000;
const ago = (months: number): Date => new Date(clock.now().getTime() - months * MONTH);
const runJob = () => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(Retention).run({ kind: 'SYSTEM', principalId: SYSTEM_PRINCIPAL }));
const SEED_TEMPLATE = '019a7c00-0000-7000-8000-00000000000d';
const FINANCIAL = ['ord.sales_order', 'bil.billing_document', 'pay.payment', 'inv.stock_movement', 'fin.journal_entry', 'platform.audit_event'];

/** Runs `sql` as the database owner with triggers off, to set a row's times in the past (the test's own setup only). */
async function backdate(sql: string, params: readonly unknown[]): Promise<void> {
  const client = await admin().connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL session_replication_role = replica');
    await client.query(sql, params as unknown[]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function refused(pool: pg.Pool, sql: string, params: readonly unknown[], code: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await expect(client.query(sql, params as unknown[]), sql).rejects.toMatchObject({ code });
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

async function allowed(pool: pg.Pool, sql: string, params: readonly unknown[]): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql, params as unknown[]);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

/** A message to an order's contact, moved through its real transitions to `status`, with a body. */
async function message(status: 'QUEUED' | 'DEFERRED_QUIET_HOURS' | 'SENT' | 'DELIVERED' | 'FAILED' | 'SUPPRESSED', body: string | null = 'HaKorem Farms: receipt R-1 for GHS 120.00'): Promise<string> {
  const id = randomUUID();
  const now = clock.now();
  const first = status === 'SUPPRESSED' ? 'SUPPRESSED' : status === 'DEFERRED_QUIET_HOURS' ? 'DEFERRED_QUIET_HOURS' : 'QUEUED';
  await app().query(
    `INSERT INTO ntf.message (id, idempotency_key, source_event_ref, source_event_type, branch_id, template_id, channel, category, recipient_kind,
                              address_masked, rendered_body, status, suppressed_reason, send_after, created_at, created_by, updated_at, updated_by)
     VALUES ($1, $2, $3, 'ord.OrderCompleted', $4, $5, 'SMS', 'TRANSACTIONAL', 'CONTACT', '+23324*****67', $6, $7, $8, $9, $10, $11, $10, $11)`,
    [id, `test:${id}`, randomUUID(), homeBranchId, SEED_TEMPLATE, body, first, first === 'SUPPRESSED' ? 'OPTED_OUT' : null, first === 'DEFERRED_QUIET_HOURS' ? now : null, now, SYSTEM_PRINCIPAL],
  );
  const step = (set: string) => app().query(`UPDATE ntf.message SET ${set}, version = version + 1 WHERE id = $1`, [id]);
  if (status === 'SENT' || status === 'DELIVERED' || status === 'FAILED') await step(`status = 'SENT', attempts = 1, sent_at = '${now.toISOString()}', provider_message_ref = 'ref-${id}'`);
  if (status === 'DELIVERED') await step(`status = 'DELIVERED', delivered_at = '${now.toISOString()}'`);
  if (status === 'FAILED') await step(`status = 'FAILED', failed_at = '${now.toISOString()}', failure_reason = 'Handset unreachable'`);
  return id;
}

async function customer(name: string, at: Date, principalId: string | null = null): Promise<string> {
  const id = randomUUID();
  const phone = `+23324${String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0')}`;
  await backdate(
    `INSERT INTO mdm.customer (id, customer_no, kind, name, phone_e164, phone_hash, email, tier_id, principal_id, status, created_at, created_by, updated_at, updated_by)
     VALUES ($1, $2, 'INDIVIDUAL', $3, $4, $5, $6, $7, $8, 'ACTIVE', $9, $10, $9, $10)`,
    [id, `C-${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`, name, phone, createHash('sha256').update(phone).digest(), `${name.split(' ')[0]!.toLowerCase()}@example.com`, tierId, principalId, at, SYSTEM_PRINCIPAL],
  );
  await backdate(
    `INSERT INTO mdm.customer_address (id, customer_id, label, recipient_name, recipient_phone_e164, line1, area, city, region, directions, is_default, created_at, created_by, updated_at, updated_by)
     VALUES ($1, $2, 'Home', $3, $4, 'Opposite the Presby school', 'Dodowa', 'Dodowa', 'Greater Accra', 'Green gate', true, $5, $6, $5, $6)`,
    [randomUUID(), id, name, phone, at, SYSTEM_PRINCIPAL],
  );
  return id;
}

async function counts(): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const table of FINANCIAL) out[table] = Number((await admin().query<{ n: string }>(`SELECT count(*) AS n FROM ${table}`)).rows[0]!.n);
  return out;
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '864000' } });
  await runSeedUnits(app(), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true }));
  homeBranchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE deleted_at IS NULL AND status = 'ACTIVE' AND NOT is_test ORDER BY created_at, code LIMIT 1")).rows[0]!.id;
  tierId = (await admin().query<{ id: string }>('SELECT id FROM mdm.customer_tier ORDER BY created_at LIMIT 1')).rows[0]!.id;
  productId = (await admin().query<{ id: string }>('SELECT id FROM mdm.product WHERE deleted_at IS NULL ORDER BY created_at LIMIT 1')).rows[0]!.id;
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Efua Mensah', grants: [{ role: 'OWNER', branchId: homeBranchId }] }), () => clock.now());
}, 600_000);

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe("a message's body may only be removed (migration 0421, DC-29, L-3)", () => {
  it('lets the body go from a value to NULL in every status, and nowhere else', async () => {
    for (const status of ['QUEUED', 'DEFERRED_QUIET_HOURS', 'SENT', 'DELIVERED', 'FAILED', 'SUPPRESSED'] as const) {
      const id = await message(status);
      await allowed(app(), 'UPDATE ntf.message SET rendered_body = NULL, version = version + 1 WHERE id = $1', [id]);
      await refused(app(), "UPDATE ntf.message SET rendered_body = 'Something else', version = version + 1 WHERE id = $1", [id], 'HK004');
      const empty = await message(status, null);
      await refused(app(), "UPDATE ntf.message SET rendered_body = 'Brought back', version = version + 1 WHERE id = $1", [empty], 'HK004');
    }
  });

  it('keeps every other column, the final states, the transitions and attempts exactly as before, with the old error code', async () => {
    const delivered = await message('DELIVERED');
    const fixed: Record<string, string> = {
      id: `'${randomUUID()}'`,
      idempotency_key: "'another-key'",
      source_event_ref: `'${randomUUID()}'`,
      source_event_type: "'ord.OrderPlaced'",
      branch_id: `'${randomUUID()}'`,
      sales_order_id: `'${randomUUID()}'`,
      template_id: `'${randomUUID()}'`,
      channel: "'WHATSAPP'",
      category: "'REMINDER'",
      recipient_kind: "'STAFF'",
      customer_id: `'${randomUUID()}'`,
      principal_id: `'${randomUUID()}'`,
      rendered_subject: "'A subject'",
      link_path: "'/r/abc'",
      created_at: "'2020-01-01T00:00:00Z'",
      created_by: `'${randomUUID()}'`,
    };
    const queued = await message('QUEUED');
    for (const [column, value] of Object.entries(fixed)) {
      await refused(app(), `UPDATE ntf.message SET ${column} = ${value}, version = version + 1 WHERE id = $1`, [queued], 'HK004');
      await refused(app(), `UPDATE ntf.message SET ${column} = ${value}, rendered_body = NULL, version = version + 1 WHERE id = $1`, [queued], 'HK004');
    }
    // A delivered or suppressed message stays final apart from its body.
    await refused(app(), "UPDATE ntf.message SET failure_reason = 'late', version = version + 1 WHERE id = $1", [delivered], 'HK004');
    await refused(app(), "UPDATE ntf.message SET failure_reason = 'late', rendered_body = NULL, version = version + 1 WHERE id = $1", [delivered], 'HK004');
    await refused(app(), "UPDATE ntf.message SET status = 'QUEUED', version = version + 1 WHERE id = $1", [delivered], 'HK004');
    const suppressed = await message('SUPPRESSED');
    await refused(app(), 'UPDATE ntf.message SET attempts = 1, version = version + 1 WHERE id = $1', [suppressed], 'HK004');
    const failed = await message('FAILED');
    await refused(app(), 'UPDATE ntf.message SET attempts = 0, version = version + 1 WHERE id = $1', [failed], 'HK004');
    await refused(app(), "UPDATE ntf.message SET status = 'DELIVERED', version = version + 1 WHERE id = $1", [failed], 'HK004');
    await allowed(app(), "UPDATE ntf.message SET status = 'QUEUED', version = version + 1 WHERE id = $1", [failed]);
    await refused(app(), "UPDATE ntf.message SET status = 'DEFERRED_QUIET_HOURS', send_after = NULL, version = version + 1 WHERE id = $1", [queued], 'HK004');
  });
});

describe("a revoked session's network details may only be removed (migration 0422, DC-27, L-3)", () => {
  it('lets the browser, address and device label of a revoked session go to NULL, and nothing else change', async () => {
    const user = await createUser(database, { name: 'Kojo Asante', grants: [{ role: 'CASHIER', branchId: homeBranchId }] });
    const session = await login(api.server, user);
    await admin().query("UPDATE iam.session SET user_agent = 'Mozilla/5.0 (Linux; Android 14)', ip_created = '102.176.65.10', revoked_at = $2, revoked_by = $3, revoke_reason = 'Signed out' WHERE id = $1", [session.sessionId, clock.now(), SYSTEM_PRINCIPAL]);
    for (const column of ['user_agent', 'ip_created', 'device_label']) await allowed(app(), `UPDATE iam.session SET ${column} = NULL WHERE id = $1`, [session.sessionId]);
    await allowed(app(), 'UPDATE iam.session SET user_agent = NULL, ip_created = NULL, device_label = NULL WHERE id = $1', [session.sessionId]);
    await refused(app(), "UPDATE iam.session SET user_agent = 'Another browser' WHERE id = $1", [session.sessionId], 'HK003');
    await refused(app(), "UPDATE iam.session SET ip_created = '10.0.0.1' WHERE id = $1", [session.sessionId], 'HK003');
    await refused(app(), "UPDATE iam.session SET device_label = 'Another till' WHERE id = $1", [session.sessionId], 'HK003');
    const others: Record<string, string> = {
      id: `'${randomUUID()}'`,
      principal_id: `'${SYSTEM_PRINCIPAL}'`,
      realm: "'CUSTOMER'",
      csrf_token_hash: `'\\x${randomBytes(32).toString('hex')}'`,
      created_at: "'2020-01-01T00:00:00Z'",
      last_seen_at: "'2020-01-01T00:00:00Z'",
      idle_expires_at: "'2020-01-01T00:00:00Z'",
      absolute_expires_at: "'2030-01-01T00:00:00Z'",
      stepped_up_at: "'2020-01-01T00:00:00Z'",
      revoked_at: "'2020-01-01T00:00:00Z'",
      revoked_by: `'${user.principalId}'`,
      revoke_reason: "'Another reason'",
    };
    for (const [column, value] of Object.entries(others)) {
      await refused(app(), `UPDATE iam.session SET ${column} = ${value} WHERE id = $1`, [session.sessionId], 'HK003');
      await refused(app(), `UPDATE iam.session SET ${column} = ${value}, user_agent = NULL WHERE id = $1`, [session.sessionId], 'HK003');
    }
    await refused(app(), 'UPDATE iam.session SET revoked_at = NULL, revoke_reason = NULL WHERE id = $1', [session.sessionId], 'HK003');
    // A live session is unchanged by the migration: it may still be seen, stepped up and revoked.
    const live = await login(api.server, user);
    await allowed(app(), "UPDATE iam.session SET last_seen_at = $2, device_label = 'Shop till' WHERE id = $1", [live.sessionId, clock.now()]);
  });
});

describe('the activity sources a customer profile waits for (ADR-0122)', () => {
  it('has one source for every module that keeps customers in its business records, read from the schema itself', async () => {
    const names = api.app.get(PersonalDataRegistry).activitySourcesOf('CUSTOMER').map((s) => s.name).sort();
    expect(names).toEqual(['bil', 'ord', 'pay', 'quo', 'whl']);
    const { rows } = await admin().query<{ schema: string }>(
      `SELECT DISTINCT n.nspname AS schema FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE c.contype = 'f' AND c.confrelid = 'mdm.customer'::regclass ORDER BY 1`,
    );
    // mdm is the profile itself; shp's carts are purged in a month and its checkouts become orders; del's deliveries
    // and ntf's messages follow an order or a customer and are no business of their own (A-480).
    expect(rows.map((r) => r.schema).filter((s) => !['mdm', 'shp', 'del', 'ntf'].includes(s))).toEqual(names);
  });

  it('answers for every customer with a record since the cutoff, and only for open business when the cutoff is ahead', async () => {
    const customers = (await admin().query<{ id: string }>('SELECT id FROM mdm.customer')).rows.map((r) => r.id);
    const sources = api.app.get(PersonalDataRegistry).activitySourcesOf('CUSTOMER');
    const tables: Record<string, string[]> = {
      ord: ['ord.sales_order'],
      bil: ['bil.billing_document'],
      pay: ['pay.payment', 'pay.store_credit_balance'],
      quo: ['quo.rfq', 'quo.quote'],
      whl: ['whl.business_account', 'whl.standing_order'],
    };
    // The seeded trading day sells to no named customer, so the test names one on a seeded order and payment, in a
    // transaction it rolls back: every source must answer for at least one customer, never vacuously.
    const named = customers[0]!;
    const union = new Set<string>();
    const everything = await admin().connect();
    try {
      await everything.query('BEGIN');
      await everything.query('SET LOCAL session_replication_role = replica');
      for (const table of ['ord.sales_order', 'pay.payment']) {
        const { rowCount } = await everything.query(`UPDATE ${table} SET customer_id = $1 WHERE id = (SELECT id FROM ${table} WHERE customer_id IS NULL ORDER BY id LIMIT 1)`, [named]);
        expect(rowCount, table).toBe(1);
      }
      await everything.query('SET LOCAL session_replication_role = origin');
      const tx = { query: (text: string, values?: unknown[]) => everything.query(text, values) } as never;
      for (const source of sources) {
        const anyRow = new Set<string>();
        for (const table of tables[source.name]!) {
          for (const r of (await everything.query<{ id: string }>(`SELECT DISTINCT customer_id AS id FROM ${table} WHERE customer_id IS NOT NULL`)).rows) anyRow.add(r.id);
        }
        expect(anyRow.size, source.name).toBeGreaterThan(0);
        const sinceLongAgo = await source.activeIn(tx, customers, new Date('2000-01-01T00:00:00Z'));
        expect([...sinceLongAgo].sort(), source.name).toEqual([...anyRow].sort());
        const open = await source.activeIn(tx, customers, new Date('2999-01-01T00:00:00Z'));
        for (const id of open) expect(anyRow.has(id), source.name).toBe(true);
        expect(await source.activeIn(tx, [], new Date())).toEqual(new Set());
        for (const id of anyRow) union.add(id);
      }
    } finally {
      await everything.query('ROLLBACK');
      everything.release();
    }
    expect(union.size).toBeGreaterThan(0);
    // An account not closed and store credit still held count whatever their age.
    const accounts = (await admin().query<{ id: string }>("SELECT customer_id AS id FROM whl.business_account WHERE deleted_at IS NULL AND status <> 'CLOSED'")).rows.map((r) => r.id);
    const whl = sources.find((s) => s.name === 'whl')!;
    const client = await app().connect();
    try {
      const open = await whl.activeIn({ query: (text: string, values?: unknown[]) => client.query(text, values) } as never, customers, new Date('2999-01-01T00:00:00Z'));
      for (const id of accounts) expect(open.has(id)).toBe(true);
    } finally {
      client.release();
    }
  });
});

describe('the daily retention job runs every target (BL-150, ADR-0122)', () => {
  it('purges and anonymises only what is past its period and idle, records each run, reports it, and touches nothing financial', async () => {
    const before = await counts();
    // CART: an idle guest cart, a cart a reminder names, a cart under a live checkout, and a cart changed today.
    const guestHash = () => randomBytes(32);
    const cart = async (at: Date, phone: string | null, customerId: string | null = null): Promise<string> => {
      const id = randomUUID();
      await backdate(
        `INSERT INTO shp.cart (id, customer_id, guest_token_hash, branch_id, contact_phone_e164, status, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6, $6)`,
        [id, customerId, customerId === null ? guestHash() : null, homeBranchId, phone, at],
      );
      await backdate("INSERT INTO shp.cart_line (id, cart_id, product_id, qty, uom, displayed_unit_price_pesewas, added_at, updated_at) VALUES ($1, $2, $3, 1, 'EA', 12000, $4, $4)", [randomUUID(), id, productId, at]);
      return id;
    };
    const idleCart = await cart(ago(2), '+233241112233');
    const keptCustomer = (await admin().query<{ id: string }>('SELECT id FROM mdm.customer ORDER BY created_at LIMIT 1')).rows[0]!.id;
    const remindedCart = await cart(ago(2), '+233241112244', keptCustomer);
    await backdate('INSERT INTO shp.abandoned_cart_notice (id, cart_id, sequence_no, idle_since, recorded_at, actor_id) VALUES ($1, $2, 1, $3, $4, $5)', [randomUUID(), remindedCart, ago(2.1), ago(2), SYSTEM_PRINCIPAL]);
    const checkoutCart = await cart(ago(2), '+233241112255');
    await backdate(
      `INSERT INTO shp.checkout_session (id, cart_id, contact_name, contact_phone_e164, fulfilment_mode, delivery_fee_pesewas, payment_terms, tax_inclusive, discount_pesewas,
                                         promotions, tax_pesewas, estimated_total_pesewas, maximum_total_pesewas, difference_preference, price_changed, reserved_until, status,
                                         branch_id, created_at, created_by, updated_at, updated_by)
       VALUES ($1, $2, 'Adjoa Frimpong', '+233241112255', 'COLLECTION', 0, 'PREPAID', true, 0, '[]', 0, 12000, 12000, 'REFUND', false, $3, 'STARTED', $4, $5, $6, $5, $6)`,
      [randomUUID(), checkoutCart, clock.now(), homeBranchId, ago(2), SYSTEM_PRINCIPAL],
    );
    const freshCart = await cart(clock.now(), '+233241112266');

    // CUSTOMER_PROFILE: idle 40 months with nothing anywhere; idle but signed in this year; and the seeded customers.
    const idle = await customer('Akua Darko', ago(40));
    const loginUser = await createUser(database, { name: 'Nana Ampofo', realm: 'CUSTOMER' });
    const signedIn = await customer('Nana Ampofo', ago(40), loginUser.principalId);
    await admin().query('UPDATE iam.user_account SET last_login_at = $2, version = version + 1 WHERE principal_id = $1', [loginUser.principalId, ago(1)]);
    const seeded = (await admin().query<{ id: string }>("SELECT id FROM mdm.customer WHERE status <> 'ANONYMISED' AND id <> ALL($1::uuid[])", [[idle, signedIn]])).rows.map((r) => r.id);
    await backdate('UPDATE mdm.customer SET created_at = $2, updated_at = $2 WHERE id = ANY($1::uuid[])', [seeded, ago(40)]);
    await backdate('UPDATE mdm.customer_address SET created_at = $2, updated_at = $2 WHERE customer_id = ANY($1::uuid[])', [seeded, ago(40)]);
    // Every seeded record of business is today's, and every seeded storefront login was made today: a seeded customer
    // with either is kept, and one with neither is anonymised like any other idle profile.
    const business = new Set<string>();
    for (const table of ['ord.sales_order', 'bil.billing_document', 'pay.payment', 'pay.store_credit_balance', 'quo.rfq', 'quo.quote', 'whl.business_account', 'whl.standing_order']) {
      for (const r of (await admin().query<{ id: string }>(`SELECT DISTINCT customer_id AS id FROM ${table} WHERE customer_id IS NOT NULL`)).rows) business.add(r.id);
    }
    const withLogin = new Set((await admin().query<{ id: string }>('SELECT id FROM mdm.customer WHERE principal_id IS NOT NULL')).rows.map((r) => r.id));
    const seededIdle = seeded.filter((id) => !business.has(id) && !withLogin.has(id));

    // NOTIFICATION_BODY: delivered 13 months ago; still queued 13 months ago; delivered today.
    const oldDelivered = await message('DELIVERED');
    const oldQueued = await message('QUEUED');
    const newDelivered = await message('DELIVERED');
    await backdate('UPDATE ntf.message SET created_at = $2, updated_at = $2 WHERE id = ANY($1::uuid[])', [[oldDelivered, oldQueued], ago(13)]);

    // SESSION: revoked and expired 13 months ago, never revoked and expired 13 months ago, and today's.
    const sessionUser = await createUser(database, { name: 'Yaa Pokua', grants: [{ role: 'CASHIER', branchId: homeBranchId }] });
    const revoked = (await login(api.server, sessionUser)).sessionId;
    const expired = (await login(api.server, sessionUser)).sessionId;
    const today = (await login(api.server, sessionUser)).sessionId;
    await backdate("UPDATE iam.session SET user_agent = 'Mozilla/5.0', ip_created = '102.176.65.11', created_at = $2, last_seen_at = $2, idle_expires_at = $2, absolute_expires_at = $2 WHERE id = ANY($1::uuid[])", [[revoked, expired], ago(13)]);
    await backdate("UPDATE iam.session SET revoked_at = $2, revoked_by = $3, revoke_reason = 'Signed out' WHERE id = $1", [revoked, ago(13), SYSTEM_PRINCIPAL]);

    // STAFF_ACCOUNT: disabled 13 months ago; active but quiet 13 months; disabled last month.
    const leaver = await createUser(database, { name: 'Kwabena Owusu', grants: [{ role: 'CASHIER', branchId: homeBranchId }], status: 'DISABLED' });
    const quiet = await createUser(database, { name: 'Esi Quaye', grants: [{ role: 'CASHIER', branchId: homeBranchId }] });
    const recentLeaver = await createUser(database, { name: 'Fiifi Arthur', grants: [{ role: 'CASHIER', branchId: homeBranchId }], status: 'DISABLED' });
    await backdate('UPDATE iam.principal SET updated_at = $2 WHERE id = ANY($1::uuid[])', [[leaver.principalId, quiet.principalId], ago(13)]);
    await backdate('UPDATE iam.user_account SET updated_at = $2, last_login_at = NULL WHERE principal_id = ANY($1::uuid[])', [[leaver.principalId, quiet.principalId], ago(13)]);
    await admin().query("UPDATE iam.user_account SET phone_e164 = '+233209998877', version = version + 1 WHERE principal_id = $1", [leaver.principalId]);
    await backdate('UPDATE iam.user_account SET updated_at = $2 WHERE principal_id = $1', [leaver.principalId, ago(13)]);
    await backdate('UPDATE iam.principal SET updated_at = $2 WHERE id = $1', [recentLeaver.principalId, ago(1)]);

    const result = await runJob();
    const ran = Object.fromEntries(result.ran.map((r) => [r.category, r.rows]));
    expect(result.untargeted).toEqual([]);
    expect(ran).toMatchObject({ CART: 2, CUSTOMER_PROFILE: 1 + seededIdle.length, NOTIFICATION_BODY: 1, SESSION: 2, STAFF_ACCOUNT: 1 });
    expect(seededIdle.length).toBeLessThan(seeded.length);

    // CART
    expect((await admin().query('SELECT 1 FROM shp.cart WHERE id = $1', [idleCart])).rows).toHaveLength(0);
    expect((await admin().query('SELECT contact_phone_e164 FROM shp.cart WHERE id = $1', [remindedCart])).rows).toEqual([{ contact_phone_e164: null }]);
    expect((await admin().query('SELECT 1 FROM shp.cart_line WHERE cart_id = ANY($1::uuid[])', [[idleCart, remindedCart]])).rows).toHaveLength(0);
    for (const id of [checkoutCart, freshCart]) {
      expect((await admin().query('SELECT 1 FROM shp.cart_line WHERE cart_id = $1', [id])).rows).toHaveLength(1);
      expect((await admin().query('SELECT contact_phone_e164 FROM shp.cart WHERE id = $1', [id])).rows[0]!.contact_phone_e164).not.toBeNull();
    }

    // CUSTOMER_PROFILE
    const status = async (id: string) => (await admin().query<{ status: string; name: string; phone_e164: string | null }>('SELECT status, name, phone_e164 FROM mdm.customer WHERE id = $1', [id])).rows[0]!;
    expect(await status(idle)).toEqual({ status: 'ANONYMISED', name: 'Erased customer', phone_e164: null });
    expect((await admin().query('SELECT recipient_name, deleted_at IS NOT NULL AS gone, delete_reason FROM mdm.customer_address WHERE customer_id = $1', [idle])).rows).toEqual([{ recipient_name: 'Erased', gone: true, delete_reason: 'Retention period ended' }]);
    expect((await status(signedIn)).status).toBe('ACTIVE');
    for (const id of seeded) expect((await status(id)).status === 'ANONYMISED', id).toBe(seededIdle.includes(id));
    // No subject key is destroyed by retention; the audit trail keeps its own period (DC-28).
    expect((await admin().query('SELECT 1 FROM platform.subject_key WHERE destroyed_at IS NOT NULL AND subject_id = $1', [idle])).rows).toHaveLength(0);

    // NOTIFICATION_BODY
    const body = async (id: string) => (await admin().query<{ rendered_body: string | null }>('SELECT rendered_body FROM ntf.message WHERE id = $1', [id])).rows[0]!.rendered_body;
    expect(await body(oldDelivered)).toBeNull();
    expect(await body(oldQueued)).not.toBeNull();
    expect(await body(newDelivered)).not.toBeNull();

    // SESSION
    const network = async (id: string) => (await admin().query('SELECT user_agent, ip_created, device_label, revoked_at IS NOT NULL AS revoked FROM iam.session WHERE id = $1', [id])).rows[0];
    expect(await network(revoked)).toEqual({ user_agent: null, ip_created: null, device_label: null, revoked: true });
    expect(await network(expired)).toEqual({ user_agent: null, ip_created: null, device_label: null, revoked: false });
    expect((await network(today))!.device_label).not.toBeNull();

    // STAFF_ACCOUNT
    const account = async (id: string) =>
      (await admin().query('SELECT u.email, u.phone_e164, u.password_hash IS NULL AS no_password, u.deleted_at IS NOT NULL AS deleted, p.display_name FROM iam.user_account u JOIN iam.principal p ON p.id = u.principal_id WHERE u.principal_id = $1', [id])).rows[0];
    expect(await account(leaver.principalId)).toEqual({ email: `erased-${leaver.principalId}@erased.invalid`, phone_e164: null, no_password: true, deleted: true, display_name: 'Kwabena Owusu' });
    expect((await account(quiet.principalId))!.deleted).toBe(false);
    expect((await account(recentLeaver.principalId))!.deleted).toBe(false);
    const sealed = await admin().query<{ subject_key_id: string | null }>("SELECT subject_key_id FROM platform.audit_event WHERE action = 'ANONYMISE' AND entity_type = 'UserAccount' AND entity_id = $1", [leaver.principalId]);
    expect(sealed.rows).toHaveLength(1);
    expect(sealed.rows[0]!.subject_key_id).not.toBeNull();

    // Each run is a retention_run row; nothing financial, stock, document or audit was removed.
    const runs = await admin().query<{ data_category: string; rows_affected: number }>('SELECT p.data_category, r.rows_affected FROM aud.retention_run r JOIN aud.retention_policy p ON p.id = r.retention_policy_id');
    for (const category of ['CART', 'CUSTOMER_PROFILE', 'NOTIFICATION_BODY', 'SESSION', 'STAFF_ACCOUNT']) expect(runs.rows.some((r) => r.data_category === category && r.rows_affected > 0), category).toBe(true);
    const after = await counts();
    for (const table of FINANCIAL.filter((t) => t !== 'platform.audit_event')) expect(after[table], table).toBe(before[table]);
    expect(after['platform.audit_event']).toBeGreaterThan(before['platform.audit_event']!);

    // A second run finds nothing more to do.
    const again = Object.fromEntries((await runJob()).ran.map((r) => [r.category, r.rows]));
    expect(again).toMatchObject({ CART: 0, CUSTOMER_PROFILE: 0, NOTIFICATION_BODY: 0, SESSION: 0, STAFF_ACCOUNT: 0 });

    // Abuse case 90 on the daily exception report: people anonymised for review, purges for information.
    const items = (await dailyReport(api, database, { clock, branchId: homeBranchId })).filter((i) => i.kind === 'DATA_PROTECTION' && i.sourceKind === 'RETENTION_RUN');
    const severityOf = (category: string) => items.find((i) => (i.details as { dataCategory?: string }).dataCategory === category)?.severity;
    expect(items.every((i) => i.abuseCases.includes(90))).toBe(true);
    expect(severityOf('CUSTOMER_PROFILE')).toBe('REVIEW');
    expect(severityOf('STAFF_ACCOUNT')).toBe('REVIEW');
    expect(severityOf('CART')).toBe('INFO');
    expect(JSON.stringify(items)).not.toContain('Akua');

    // A failed message whose body is gone can no longer be retried (BODY_REMOVED).
    const failed = await message('FAILED');
    await app().query('UPDATE ntf.message SET rendered_body = NULL, version = version + 1 WHERE id = $1', [failed]);
    const retry = await consolePost(api.server, owner, `/v1/notifications/messages/${failed}/retry`).send({});
    expect(retry.status, JSON.stringify(retry.body)).toBe(422);
    expect(retry.body.error).toMatchObject({ code: 'MESSAGE_NOT_RETRYABLE', details: [{ field: '/id', code: 'BODY_REMOVED' }] });
  }, 300_000);

  it('runs only as the Scheduler', async () => {
    await expect(api.app.get(Retention).run({ kind: 'USER', principalId: SYSTEM_PRINCIPAL } as never)).rejects.toThrow(/SYSTEM principal only/);
  });
});
