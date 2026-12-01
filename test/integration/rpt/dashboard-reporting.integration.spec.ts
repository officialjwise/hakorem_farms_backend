import { randomUUID } from 'node:crypto';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DASHBOARD_ALERTS } from '../../../src/modules/rpt/domain/dashboard';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { documentWorker } from '../../support/documents';
import { consoleGet, createUser, enrolAndLogin, relaxRateLimits, testStartTime, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The owner dashboard's move (B12 continued 10, FR-RPT-001, NFR-023, ADR-0106, A-420) on the seeded farm with its
 * trading day: every figure answers in the one request, none pending, `exceptionsToday` and `alerts` from the day's
 * exception report as its reader would see it; the figures are read on the reporting connection (the reporting role
 * losing a view breaks the dashboard, the application's role keeping it does not); an answer is kept for
 * DASHBOARD_CACHE_SECONDS for readers of the same branches only, and is answered again after; a cold answer stays within
 * its budget.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession;
let secondOwner: TestSession;
let otherBranchOwner: TestSession;
let manager: TestSession;
let branchId: string;
let today: string;
const admin = () => database.pool('admin');
const dashboard = (session: TestSession, query = '') => consoleGet(api.server, session, `/v1/dashboard/owner${query}`);
const report = (session: TestSession) => consoleGet(api.server, session, `/v1/exceptions/daily-report?date=${today}&branchId=${branchId}`);
const CACHE_SECONDS = 30;
/** A cold answer on the seeded farm, every figure computed, within this budget (NFR-001's read target, ten times over). */
const COLD_BUDGET_MS = 3_000;

/** One exception item raised now at the branch, as the projector would write it. */
async function raise(severity: 'INFO' | 'REVIEW' | 'URGENT', summary: string, restrictedTo: string | null = null): Promise<string> {
  const key = `test:${randomUUID()}`;
  const { rows } = await admin().query<{ id: string }>(
    `INSERT INTO rpt.exception_item (id, source_key, exception_date, branch_id, kind, source_kind, abuse_cases, severity, summary, details, raised_at, restricted_to, projected_at)
     VALUES (rpt.exception_item_id($1), $1, $2::date, $3, 'STOCK_ADJUSTMENT', NULL, '{5}', $4, $5, '{}', $6, $7, $6) RETURNING id`,
    [key, today, branchId, severity, summary, clock.now(), restrictedTo],
  );
  return rows[0]!.id;
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200', DASHBOARD_CACHE_SECONDS: String(CACHE_SECONDS) } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true }));
  await documentWorker(api, database, clock).settle();
  today = toBusinessDate(clock.now());
  branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  const other = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code <> 'DDW' ORDER BY code LIMIT 1")).rows[0]!.id;
  const now = () => clock.now();
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }] }), now);
  secondOwner = await enrolAndLogin(api.server, await createUser(database, { name: 'Kwame Owusu', grants: [{ role: 'OWNER', branchId }] }), now);
  otherBranchOwner = await enrolAndLogin(api.server, await createUser(database, { name: 'Esi Owusu', grants: [{ role: 'OWNER', branchId: other }] }), now);
  manager = await enrolAndLogin(api.server, await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] }), now);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('every figure in one request, the exceptions from the daily exception report', () => {
  it('answers with nothing pending, within its budget, the exception count and alerts as the day’s report has them', async () => {
    await raise('URGENT', 'Thirty eggs written off at Dodowa');
    await raise('INFO', 'A note only');
    const started = Date.now();
    const response = await dashboard(owner);
    const elapsed = Date.now() - started;
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(elapsed).toBeLessThan(COLD_BUDGET_MS);
    expect(response.body.pendingFigures).toEqual([]);
    for (const [figure, value] of Object.entries(response.body)) if (figure !== 'branchId') expect(value, figure).not.toBeNull();
    const day = await report(owner);
    expect(day.status).toBe(200);
    expect(response.body.exceptionsToday).toBe(day.body.items.length);
    const open = (day.body.items as { severity: string; review: unknown; summary: string }[]).filter((i) => i.review === null && i.severity !== 'INFO');
    expect(response.body.alerts).toHaveLength(Math.min(open.length, DASHBOARD_ALERTS));
    expect(response.body.alerts[0]).toEqual({ kind: expect.any(String), severity: 'URGENT', summary: expect.any(String), link: `/exceptions?date=${today}` });
    expect(response.body.alerts).toContainEqual({ kind: 'STOCK_ADJUSTMENT', severity: 'URGENT', summary: 'Thirty eggs written off at Dodowa', link: `/exceptions?date=${today}` });
    expect((response.body.alerts as { summary: string }[]).map((a) => a.summary)).toContain('Thirty eggs written off at Dodowa');
    expect((response.body.alerts as { summary: string }[]).map((a) => a.summary)).not.toContain('A note only');
  });

  it('counts an item about the investor books only for a reader who may read them, as the report does', async () => {
    clock.advanceBy(CACHE_SECONDS * 1_000);
    const before = (await dashboard(owner)).body.exceptionsToday as number;
    clock.advanceBy(CACHE_SECONDS * 1_000);
    await raise('REVIEW', 'Distribution paid', 'cap.capital.read');
    await admin().query(
      "DELETE FROM iam.role_permission WHERE permission_code = 'cap.capital.read' AND role_id = (SELECT id FROM iam.role WHERE code = 'OWNER')",
    );
    try {
      expect((await dashboard(owner)).body.exceptionsToday).toBe(before);
      expect((await report(owner)).body.items).toHaveLength(before);
    } finally {
      await admin().query(
        `INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by)
         SELECT r.id, 'cap.capital.read', '01900000-0000-7000-8000-000000000001', '01900000-0000-7000-8000-000000000001' FROM iam.role r WHERE r.code = 'OWNER'`,
      );
    }
    clock.advanceBy(CACHE_SECONDS * 1_000);
    expect((await dashboard(owner)).body.exceptionsToday).toBe(before + 1);
  });

  it('refuses every role without the owner dashboard', async () => {
    expect((await dashboard(manager)).status).toBe(403);
  });
});

describe('read on the reporting connection', () => {
  it('fails when the reporting role cannot read a view the application’s role still reads', async () => {
    clock.advanceBy(CACHE_SECONDS * 1_000);
    await admin().query('REVOKE SELECT ON inv.pub_stock_value FROM hk_report');
    try {
      expect((await dashboard(owner)).status).toBe(500);
      expect((await admin().query("SELECT has_table_privilege('hk_app', 'inv.pub_stock_value', 'SELECT') AS app")).rows[0]!.app).toBe(true);
    } finally {
      await admin().query('GRANT SELECT ON inv.pub_stock_value TO hk_report');
    }
    expect((await dashboard(owner)).status).toBe(200);
  });
});

describe('the answer kept for a moment (DASHBOARD_CACHE_SECONDS)', () => {
  it('answers the same figures and asOf to readers of the same branches until it is too old, then reads again', async () => {
    clock.advanceBy(CACHE_SECONDS * 1_000);
    const first = await dashboard(owner);
    expect(first.status).toBe(200);
    await raise('URGENT', 'Goat G-0171 sold at two tills');
    clock.advanceBy((CACHE_SECONDS - 1) * 1_000);
    const kept = await dashboard(secondOwner);
    expect(kept.body.asOf).toBe(first.body.asOf);
    expect(kept.body.exceptionsToday).toBe(first.body.exceptionsToday);
    // Another question is another answer: a branch named, or another reader's branches.
    expect((await dashboard(owner, `?branchId=${branchId}`)).body.exceptionsToday).toBe(first.body.exceptionsToday + 1);
    const elsewhere = await dashboard(otherBranchOwner);
    expect(elsewhere.status).toBe(200);
    expect(elsewhere.body.branchIds).not.toEqual(first.body.branchIds);
    clock.advanceBy(1_000);
    const fresh = await dashboard(owner);
    expect(fresh.body.asOf).toBe(clock.now().toISOString());
    expect(fresh.body.exceptionsToday).toBe(first.body.exceptionsToday + 1);
  });

  it('still authorises every request: a reader who lost the dashboard is refused a kept answer', async () => {
    const kept = await dashboard(owner);
    expect(kept.status).toBe(200);
    await admin().query("DELETE FROM iam.role_permission WHERE permission_code = 'rpt.dashboard.owner' AND role_id = (SELECT id FROM iam.role WHERE code = 'OWNER')");
    try {
      expect((await dashboard(secondOwner)).status).toBe(403);
    } finally {
      await admin().query(
        `INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by)
         SELECT r.id, 'rpt.dashboard.owner', '01900000-0000-7000-8000-000000000001', '01900000-0000-7000-8000-000000000001' FROM iam.role r WHERE r.code = 'OWNER'`,
      );
    }
  });
});
