import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EXCEPTION_KINDS } from '../../../src/modules/rpt/domain/exception-kinds';
import { migrate, rollback } from '../../../src/platform/database/migration-runner';
import { SEED_INTEGRATION, SEED_WEBHOOK } from '../../../src/seed/farm-api';
import { SEED_LABOUR_RUN, SEED_PORTAL_INVESTORS, SEED_REPORT_RUN, SEED_REPORT_SCHEDULE } from '../../../src/seed/farm-rpt';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { documentWorker } from '../../support/documents';
import { consoleGet, createUser, enrolAndLogin, login, relaxRateLimits, setPortalPassword, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The seeded farm's reporting slice (B12 continued 4, A-392), loaded as `pnpm db:seed` loads it: two investors with a
 * portal login and no usable password until the reset, one posted CST labour run, and the daily exception report of
 * the seed's day answering at least one item of every kind, the invented ones marked SEED; a second run writes nothing.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
const staffPassword = `Seed-${randomUUID()}`;
const admin = () => database.pool('admin');
const units = () => seedUnits({ SEED_STAFF_PASSWORD: staffPassword }, { tradingDay: true, investors: true, reporting: true });
let owner: TestSession;

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200' } });
  await runSeedUnits(database.pool('app'), api.app, units());
  await documentWorker(api, database, clock).settle();
  const branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Kwabena Owusu', grants: [{ role: 'OWNER', branchId }] }), () => clock.now());
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('the seeded farm for reporting (B12 continued 4)', () => {
  it('answers an item of every exception kind on the seed day, each invented item marked SEED', async () => {
    const today = toBusinessDate(clock.now());
    const report = await consoleGet(api.server, owner, `/v1/exceptions/daily-report?date=${today}`);
    expect(report.status, JSON.stringify(report.body)).toBe(200);
    const items = report.body.items as { kind: string; summary: string; details: Record<string, unknown>; abuseCases: number[] }[];
    const kinds = new Set(items.map((i) => i.kind));
    expect(EXCEPTION_KINDS.filter((k) => !kinds.has(k))).toEqual([]);
    const invented = items.filter((i) => i.details['seed'] === true);
    expect(invented.length).toBeGreaterThan(EXCEPTION_KINDS.length - 3);
    expect(invented.every((i) => i.summary.endsWith('(SEED)'))).toBe(true);
    // The two kinds the sweep raises from the seed's own records, never invented.
    for (const kind of ['ORDER_SPLITTING', 'BULK_EXPORT']) {
      expect(items.some((i) => i.kind === kind && i.details['seed'] !== true), kind).toBe(true);
    }
    // Nothing invented entered the outbox: the ledger, stock and messages never saw it.
    const outbox = await admin().query("SELECT 1 FROM platform.outbox_message WHERE subject_type = 'SeedExceptionSource'");
    expect(outbox.rows).toEqual([]);
  });

  it('gives two seeded investors a portal login that signs in only once the investor sets a password', async () => {
    for (const name of SEED_PORTAL_INVESTORS) {
      const { rows } = await admin().query<{ principal_id: string | null; realm: string; phone_e164: string }>(
        'SELECT i.principal_id, u.realm, u.phone_e164 FROM cap.investor i JOIN iam.user_account u ON u.principal_id = i.principal_id WHERE i.legal_name = $1',
        [name],
      );
      expect(rows, name).toHaveLength(1);
      expect(rows[0]!.realm).toBe('INVESTOR');
      // No password was seeded: the seed's own staff password, or any other, is refused.
      await expect(login(api.server, { principalId: rows[0]!.principal_id!, identifier: rows[0]!.phone_e164, password: staffPassword, realm: 'INVESTOR' })).rejects.toThrow(/gave 401/);
      const portal = await enrolAndLogin(api.server, await setPortalPassword(database, rows[0]!.principal_id!), () => clock.now());
      const me = await consoleGet(api.server, portal, '/v1/investor/me');
      expect(me.status, JSON.stringify(me.body)).toBe(200);
      expect(me.body.investor.name).toBe(name);
    }
    const others = await admin().query("SELECT count(*)::int AS n FROM cap.investor WHERE principal_id IS NOT NULL");
    expect(others.rows[0].n).toBe(SEED_PORTAL_INVESTORS.length);
  });

  it('posts one CST labour run over the pens, made by the Accountant and posted by the Manager, its lines summing exactly', async () => {
    const runs = await consoleGet(api.server, owner, '/v1/costing/overhead-allocations');
    expect(runs.status, JSON.stringify(runs.body)).toBe(200);
    const [run] = runs.body.data as { status: string; totalPesewas: number; createdBy: { id: string }; postedBy: { id: string } | null; lines: { amountPesewas: number }[]; scopeLocation: { code: string } }[];
    expect(runs.body.data).toHaveLength(1);
    expect([run!.status, run!.totalPesewas, run!.scopeLocation.code]).toEqual(['POSTED', Number(SEED_LABOUR_RUN.totalPesewas), SEED_LABOUR_RUN.location]);
    expect(run!.lines.reduce((sum, l) => sum + l.amountPesewas, 0)).toBe(Number(SEED_LABOUR_RUN.totalPesewas));
    expect(run!.postedBy!.id).not.toBe(run!.createdBy.id);
  });

  it("grants the reports as CR-062 asks: the Owner, the Manager and the Accountant read and export, a bulk export the Owner's alone, the operational reports the Owner's and the Manager's (A-405)", async () => {
    const { rows } = await admin().query<{ role: string; codes: string[] }>(
      `SELECT r.code AS role, array_agg(rp.permission_code ORDER BY rp.permission_code) FILTER (WHERE rp.permission_code IS NOT NULL) AS codes
         FROM iam.role r LEFT JOIN iam.role_permission rp ON rp.role_id = r.id AND (rp.permission_code LIKE 'rpt.report.%' OR rp.permission_code = 'fin.report.read')
        WHERE r.deleted_at IS NULL GROUP BY r.code ORDER BY r.code`,
    );
    const held = Object.fromEntries(rows.map((r) => [r.role, r.codes ?? []]));
    expect(held['OWNER']).toEqual(['fin.report.read', 'rpt.report.export', 'rpt.report.export.bulk', 'rpt.report.operational', 'rpt.report.read']);
    expect(held['MANAGER']).toEqual(['rpt.report.export', 'rpt.report.operational', 'rpt.report.read']);
    expect(held['ACCOUNTANT']).toEqual(['fin.report.read', 'rpt.report.export', 'rpt.report.read']);
    for (const role of Object.keys(held).filter((r) => !['OWNER', 'MANAGER', 'ACCOUNTANT'].includes(r))) expect(held[role], role).toEqual([]);
    const bulk = await admin().query<{ requires_step_up: boolean }>("SELECT requires_step_up FROM iam.permission WHERE code = 'rpt.report.export.bulk'");
    expect(bulk.rows[0]!.requires_step_up).toBe(true);
  });

  it('seeds one report run: the Accountant’s sales summary of the week on screen, recorded with its row count and no row of it kept (B12 continued 7)', async () => {
    const { rows } = await admin().query<{ report_code: string; format: string; status: string; row_count: number; file_id: string | null; actor: string; days: number }>(
      `SELECT r.report_code, r.format, r.status, r.row_count, r.file_id, p.display_name AS actor, (r.parameters->>'to')::date - (r.parameters->>'from')::date + 1 AS days
         FROM rpt.report_run r JOIN iam.principal p ON p.id = r.actor_id`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ report_code: SEED_REPORT_RUN.code, format: 'SCREEN', status: 'READY', file_id: null, days: SEED_REPORT_RUN.days });
    expect(rows[0]!.row_count).toBeGreaterThan(0);
    expect((await admin().query("SELECT count(*)::int AS n FROM iam.principal p JOIN iam.role_grant g ON g.principal_id = p.id JOIN iam.role r ON r.id = g.role_id WHERE r.code = 'ACCOUNTANT' AND p.display_name = $1", [rows[0]!.actor])).rows[0].n).toBeGreaterThan(0);
  });

  it('seeds one report schedule: the Accountant’s weekly sales summary of the day before, to the Accountant and the Owner, nothing sent yet (B12 continued 9)', async () => {
    const { rows } = await admin().query<{ report_code: string; cron: string; format: string; parameters: Record<string, unknown>; recipients: string[]; maker: string; occurrences: number }>(
      `SELECT s.report_code, s.cron, s.format, s.parameters, ARRAY(SELECT r.code FROM iam.role_grant g JOIN iam.role r ON r.id = g.role_id WHERE g.principal_id = ANY (s.recipient_principal_ids) ORDER BY r.code) AS recipients,
              (SELECT r.code FROM iam.role_grant g JOIN iam.role r ON r.id = g.role_id WHERE g.principal_id = s.created_by LIMIT 1) AS maker,
              (SELECT count(*)::int FROM rpt.report_schedule_occurrence o WHERE o.schedule_id = s.id) AS occurrences
         FROM rpt.report_schedule s`,
    );
    expect(rows).toEqual([
      { report_code: SEED_REPORT_SCHEDULE.code, cron: SEED_REPORT_SCHEDULE.cron, format: SEED_REPORT_SCHEDULE.format, parameters: { relativeDate: 'YESTERDAY' }, recipients: ['ACCOUNTANT', 'OWNER'], maker: 'ACCOUNTANT', occurrences: 0 },
    ]);
  });

  it('grants the schedules as FR-RPT-006 names their actors: the Owner and the Accountant schedule, the Manager reads them (A-419)', async () => {
    const { rows } = await admin().query<{ role: string; codes: string[] }>(
      `SELECT r.code AS role, array_agg(rp.permission_code ORDER BY rp.permission_code) FILTER (WHERE rp.permission_code IS NOT NULL) AS codes
         FROM iam.role r LEFT JOIN iam.role_permission rp ON rp.role_id = r.id AND rp.permission_code LIKE 'rpt.schedule.%'
        WHERE r.deleted_at IS NULL GROUP BY r.code ORDER BY r.code`,
    );
    const held = Object.fromEntries(rows.map((r) => [r.role, r.codes ?? []]));
    expect(held['OWNER']).toEqual(['rpt.schedule.manage', 'rpt.schedule.read']);
    expect(held['ACCOUNTANT']).toEqual(['rpt.schedule.manage', 'rpt.schedule.read']);
    expect(held['MANAGER']).toEqual(['rpt.schedule.read']);
    for (const role of Object.keys(held).filter((r) => !['OWNER', 'MANAGER', 'ACCOUNTANT'].includes(r))) expect(held[role], role).toEqual([]);
  });

  it('holds an API client with no usable secret (B12 continued 13): one integration, its only key revoked', async () => {
    const integration = (await admin().query("SELECT i.name, i.status, i.principal_id FROM api.integration i")).rows;
    expect(integration).toEqual([expect.objectContaining({ name: SEED_INTEGRATION.name, status: 'ACTIVE' })]);
    const keys = (await admin().query('SELECT revoked_at, revoke_reason FROM iam.api_credential WHERE principal_id = $1', [integration[0].principal_id])).rows;
    expect(keys).toEqual([{ revoked_at: expect.any(Date), revoke_reason: 'Seeded with no usable secret' }]);
    expect((keys[0]!.revoked_at as Date).getTime()).toBeLessThanOrEqual(clock.now().getTime());
  });

  it('holds the integration\'s webhook endpoint (B12 continued 14): at a documentation address, paused, nothing ever sent', async () => {
    const endpoints = (await admin().query('SELECT url, event_types, status FROM api.webhook_endpoint')).rows;
    expect(endpoints).toEqual([{ url: SEED_WEBHOOK.url, event_types: [...SEED_WEBHOOK.eventTypes], status: 'PAUSED' }]);
    expect((await admin().query("SELECT count(*)::int AS n FROM api.webhook_delivery WHERE event_type <> 'api.WebhookTest'")).rows[0].n).toBe(0);
  });

  it('writes nothing on a second run, and the seeded ledger still balances', async () => {
    const count = async () => (await admin().query<{ n: number }>("SELECT (SELECT count(*) FROM rpt.exception_item)::int + (SELECT count(*) FROM rpt.report_run)::int + (SELECT count(*) FROM rpt.report_schedule)::int + (SELECT count(*) FROM pur.purchase_order)::int + (SELECT count(*) FROM fin.journal_entry)::int + (SELECT count(*) FROM api.integration)::int + (SELECT count(*) FROM iam.api_credential)::int AS n")).rows[0]!.n;
    const before = await count();
    await runSeedUnits(database.pool('app'), api.app, units());
    expect(await count()).toBe(before);
    const balance = await admin().query<{ d: string; c: string }>("SELECT COALESCE(sum(amount_pesewas) FILTER (WHERE side = 'D'), 0)::text AS d, COALESCE(sum(amount_pesewas) FILTER (WHERE side = 'C'), 0)::text AS c FROM fin.journal_line");
    expect(balance.rows[0]!.d).toBe(balance.rows[0]!.c);
  });

  it('runs again after its last migration is rolled back and applied again, as the setup\'s second run does', async () => {
    const migrations = resolve(process.cwd(), 'migrations');
    expect(await rollback(database.url('admin'), migrations)).toMatchObject({ kind: 'ROLLED_BACK', name: '0415_inv_publish_stock_exception_people' });
    await migrate(database.url('admin'), migrations);
    await runSeedUnits(database.pool('app'), api.app, units());
    expect((await admin().query('SELECT count(*)::int AS n FROM api.integration')).rows[0].n).toBe(1);
  });
});
