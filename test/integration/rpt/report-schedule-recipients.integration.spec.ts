import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { consoleGet, consolePost, createBranch, createUser, enrolAndLogin, login, relaxRateLimits, testStartTime, type RoleCode, type TestSession, type TestUser } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * Who a scheduled report may be sent to (CR-068, FR-RPT-006, A-465): under `rpt.schedule.manage`, the active staff who
 * may be sent a given report at a given branch, ids and display names only, judged exactly as `createReportSchedule`
 * judges a recipient, so a schedule's maker needs no permission over staff accounts (`iam.user.read`) to pick them. The
 * caller must be able to run and export the report there themselves, as a schedule's maker must; every other role,
 * and the Owner of another branch, is refused.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession;
let elsewhereOwner: TestSession;
let accountantUser: TestUser;
let accountant: TestSession;
let managerUser: TestUser;
let manager: TestSession;
let cashierUser: TestUser;
let leaverUser: TestUser;
let ownerUser: TestUser;
const wrong = new Map<string, TestSession>();
let branchId: string;
const admin = () => database.pool('admin');
const recipients = (session: TestSession, query: string) => consoleGet(api.server, session, `/v1/report-schedules/recipients${query}`);
const allIds = async (session: TestSession, query: string): Promise<string[]> => {
  const ids: string[] = [];
  let cursor: string | null = null;
  do {
    const response = await recipients(session, `${query}&limit=2${cursor === null ? '' : `&cursor=${encodeURIComponent(cursor)}`}`);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    ids.push(...(response.body.data as { id: string }[]).map((r) => r.id));
    cursor = response.body.page.nextCursor as string | null;
  } while (cursor !== null);
  return ids;
};

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '864000' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  ownerUser = await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }] });
  owner = await enrolAndLogin(api.server, ownerUser, () => clock.now());
  const other = await createBranch(database, 'ADA');
  elsewhereOwner = await enrolAndLogin(api.server, await createUser(database, { name: 'Esi Quaye', grants: [{ role: 'OWNER', branchId: other.branchId }] }), () => clock.now());
  accountantUser = await createUser(database, { name: 'Yaw Agyeman', grants: [{ role: 'ACCOUNTANT', branchId }] });
  accountant = await enrolAndLogin(api.server, accountantUser, () => clock.now());
  managerUser = await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] });
  manager = await enrolAndLogin(api.server, managerUser, () => clock.now());
  cashierUser = await createUser(database, { name: 'Kojo Mensah', grants: [{ role: 'CASHIER', branchId }] });
  leaverUser = await createUser(database, { name: 'Kwabena Darko', grants: [{ role: 'ACCOUNTANT', branchId }] });
  await admin().query("UPDATE iam.principal SET status = 'DISABLED', version = version + 1 WHERE id = $1", [leaverUser.principalId]);
  for (const role of ['STOREKEEPER', 'CASHIER', 'SALES', 'DRIVER', 'FARM_HAND'] as const satisfies readonly RoleCode[]) {
    wrong.set(role, await login(api.server, await createUser(database, { name: `Wrong ${role.toLowerCase()}`, grants: [{ role, branchId }] })));
  }
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('who may list the recipients (CR-068)', () => {
  it('lets the Accountant list who a report may be sent to, needing no permission over staff accounts', async () => {
    const response = await recipients(accountant, `?reportCode=SALES_SUMMARY&branchId=${branchId}`);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect((response.body.data as { id: string }[]).map((r) => r.id)).toContain(accountantUser.principalId);
  });

  it('refuses the Manager, who reads schedules but does not make them, and every role without the permission', async () => {
    expect((await recipients(manager, `?reportCode=SALES_SUMMARY&branchId=${branchId}`)).status).toBe(403);
    for (const [role, session] of wrong) {
      const response = await recipients(session, `?reportCode=SALES_SUMMARY&branchId=${branchId}`);
      expect(response.status, role).toBe(403);
      expect(Object.keys(response.body), role).toEqual(['error']);
    }
  });

  it('refuses the Owner of another branch, for this branch and for a branch that does not exist, alike', async () => {
    const real = await recipients(elsewhereOwner, `?reportCode=SALES_SUMMARY&branchId=${branchId}`);
    const made = await recipients(elsewhereOwner, `?reportCode=SALES_SUMMARY&branchId=${randomUUID()}`);
    expect([real.status, made.status]).toEqual([403, 403]);
    expect(real.body.error.code).toBe(made.body.error.code);
  });

  it('refuses a caller who may not run the report themselves, as a schedule maker is refused: the Accountant and the mortality rate', async () => {
    expect((await recipients(accountant, `?reportCode=MORTALITY_RATE&branchId=${branchId}`)).status).toBe(403);
  });

  it('answers 404 for a report it does not know, and 400 without a report code', async () => {
    expect((await recipients(owner, `?reportCode=NO_SUCH_REPORT&branchId=${branchId}`)).status).toBe(404);
    expect((await recipients(owner, `?branchId=${branchId}`)).status).toBe(400);
    expect((await recipients(owner, `?reportCode=SALES_SUMMARY&role=OWNER`)).status).toBe(400);
  });
});

describe('what the list holds (CR-068)', () => {
  it('names the active staff who may be sent the report there, by id and display name only, in name order', async () => {
    const response = await recipients(owner, `?reportCode=SALES_SUMMARY&branchId=${branchId}&limit=100`);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    const data = response.body.data as { id: string; displayName: string }[];
    for (const row of data) expect(Object.keys(row).sort()).toEqual(['displayName', 'id']);
    const ids = data.map((r) => r.id);
    expect(ids).toEqual(expect.arrayContaining([ownerUser.principalId, accountantUser.principalId, managerUser.principalId]));
    // The cashier may not run the sales summary; the leaver is disabled; neither is offered.
    expect(ids).not.toContain(cashierUser.principalId);
    expect(ids).not.toContain(leaverUser.principalId);
    expect(data.find((r) => r.id === accountantUser.principalId)?.displayName).toBe('Yaw Agyeman');
    const names = data.map((r) => r.displayName);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
  });

  it('offers exactly the recipients createReportSchedule accepts', async () => {
    const ids = await allIds(owner, `?reportCode=SALES_SUMMARY&branchId=${branchId}`);
    expect(ids.length).toBeGreaterThan(2);
    expect(new Set(ids).size).toBe(ids.length);
    const accepted = await consolePost(api.server, owner, '/v1/report-schedules', randomUUID()).send({
      reportCode: 'SALES_SUMMARY',
      branchId,
      parameters: { relativeDate: 'YESTERDAY' },
      cron: '0 7 * * *',
      format: 'PDF',
      recipientIds: ids.slice(0, 20),
    });
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(201);
    const refused = await consolePost(api.server, owner, '/v1/report-schedules', randomUUID()).send({
      reportCode: 'SALES_SUMMARY',
      branchId,
      parameters: { relativeDate: 'YESTERDAY' },
      cron: '0 7 * * *',
      format: 'PDF',
      recipientIds: [cashierUser.principalId],
    });
    expect(refused.body.error.details).toEqual([expect.objectContaining({ field: '/recipientIds/0', code: 'RECIPIENT_NOT_PERMITTED' })]);
  });

  it('pages by a cursor bound to its report and branch', async () => {
    const first = await recipients(owner, `?reportCode=SALES_SUMMARY&branchId=${branchId}&limit=1`);
    expect(first.body.page).toMatchObject({ limit: 1, hasMore: true });
    const cursor = encodeURIComponent(first.body.page.nextCursor as string);
    expect((await recipients(owner, `?reportCode=PURCHASES&branchId=${branchId}&cursor=${cursor}`)).status).toBe(400);
  });

  it('lists nobody for a bulk report, which is never scheduled', async () => {
    const response = await recipients(owner, `?reportCode=CUSTOMER_LIST&branchId=${branchId}`);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(response.body.data).toEqual([]);
  });
});
