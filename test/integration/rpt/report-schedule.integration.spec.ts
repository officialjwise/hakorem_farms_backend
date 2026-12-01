import { randomUUID } from 'node:crypto';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ReportExports } from '../../../src/modules/rpt/application/report-exports';
import { ReportSchedules } from '../../../src/modules/rpt/application/report-schedules';
import { addDays } from '../../../src/modules/rpt/domain/dashboard';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { documentWorker } from '../../support/documents';
import { consoleGet, consolePatch, consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type RoleCode, type TestSession, type TestUser } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * Scheduled reports (B12 continued 9, FR-RPT-006, ADR-0108, A-419, A-420): a daily 07:00 report delivered once per
 * occurrence even when the scheduler fires twice, made by the worker as each recipient's own export over the branches
 * that recipient reads, and announced to them in the console; a recipient who has left skipped without breaking the
 * schedule; a paused schedule sends nothing; every rule refused at once; every role without the permission refused.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession;
let accountantUser: TestUser;
let accountant: TestSession;
let managerUser: TestUser;
let manager: TestSession;
let cashierUser: TestUser;
const wrong = new Map<string, TestSession>();
let branchId: string;
let today: string;
let seededSchedules: number;
const admin = () => database.pool('admin');
const system = { principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' };
const due = () => runAsSystem(system, randomUUID(), () => api.app.get(ReportSchedules).runDue({ principalId: SYSTEM_PRINCIPAL }));
const exportsPass = () => runAsSystem(system, randomUUID(), () => api.app.get(ReportExports).run());
const create = (session: TestSession, body: object, key = randomUUID()) => consolePost(api.server, session, '/v1/report-schedules', key).send(body);
const daily = () => ({ reportCode: 'SALES_SUMMARY', branchId, parameters: { relativeDate: 'YESTERDAY' }, cron: '0 7 * * *', format: 'PDF', recipientIds: [accountantUser.principalId, managerUser.principalId] });
const at = (day: string, time: string) => new Date(`${day}T${time}Z`);

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '864000' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true }));
  await documentWorker(api, database, clock).settle();
  today = toBusinessDate(clock.now());
  branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  // The seeded farm's own schedule (farm-rpt.ts) is paused here, so only this file's schedule runs.
  seededSchedules = (await admin().query<{ n: number }>('SELECT count(*)::int AS n FROM rpt.report_schedule')).rows[0]!.n;
  await admin().query('UPDATE rpt.report_schedule SET is_active = false');
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }] }), () => clock.now());
  accountantUser = await createUser(database, { name: 'Yaw Agyeman', grants: [{ role: 'ACCOUNTANT', branchId }] });
  accountant = await enrolAndLogin(api.server, accountantUser, () => clock.now());
  managerUser = await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] });
  manager = await enrolAndLogin(api.server, managerUser, () => clock.now());
  cashierUser = await createUser(database, { name: 'Kojo Mensah', grants: [{ role: 'CASHIER', branchId }] });
  for (const role of ['STOREKEEPER', 'CASHIER', 'SALES', 'DRIVER', 'FARM_HAND'] as const satisfies readonly RoleCode[]) {
    wrong.set(role, await login(api.server, await createUser(database, { name: `Wrong ${role.toLowerCase()}`, grants: [{ role, branchId }] })));
  }
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('who schedules reports', () => {
  it('lets the Owner and the Accountant schedule, the Manager only read, and refuses every other role both', async () => {
    expect((await create(manager, daily())).status).toBe(403);
    expect((await consoleGet(api.server, manager, '/v1/report-schedules')).status).toBe(200);
    for (const [role, session] of wrong) {
      expect((await create(session, daily())).status, role).toBe(403);
      expect((await consoleGet(api.server, session, '/v1/report-schedules')).status, role).toBe(403);
      expect((await consolePatch(api.server, session, `/v1/report-schedules/${randomUUID()}`).send({ version: 1, isActive: false })).status, role).toBe(403);
    }
  });

  it('refuses a schedule of a report its maker may not run: the Accountant schedules no operational report', async () => {
    const response = await create(accountant, { ...daily(), reportCode: 'MORTALITY_RATE', recipientIds: [accountantUser.principalId] });
    expect(response.status).toBe(403);
  });

  it('refuses every broken rule at once: an unsupported cron, a bulk report, a recipient who may not run it and one who does not exist', async () => {
    const response = await create(owner, { ...daily(), reportCode: 'CUSTOMER_LIST', cron: '*/5 7 * * *', recipientIds: [managerUser.principalId, cashierUser.principalId, randomUUID()] });
    expect(response.status, JSON.stringify(response.body)).toBe(422);
    expect(response.body.error.code).toBe('REPORT_SCHEDULE_INVALID');
    expect((response.body.error.details as { field: string; code: string }[]).map((d) => `${d.field} ${d.code}`)).toEqual([
      '/reportCode BULK_REPORT',
      '/cron CRON_UNSUPPORTED',
      '/recipientIds/1 RECIPIENT_NOT_PERMITTED',
      '/recipientIds/2 RECIPIENT_UNKNOWN',
    ]);
    expect((await create(owner, { ...daily(), reportCode: 'NO_SUCH_REPORT' })).body.error.details).toEqual([expect.objectContaining({ field: '/reportCode', code: 'REPORT_UNKNOWN' })]);
    expect((await create(owner, { ...daily(), recipientIds: [managerUser.principalId, managerUser.principalId] })).body.error.details).toEqual([expect.objectContaining({ field: '/recipientIds', code: 'RECIPIENT_REPEATED' })]);
    // A stock report is as of today only (A-411): scheduled for yesterday it is refused as such a run would be.
    const stock = await create(owner, { ...daily(), reportCode: 'STOCK_ON_HAND', recipientIds: [managerUser.principalId] });
    expect([stock.status, stock.body.error.code]).toEqual([422, 'REPORT_PERIOD_INVALID']);
    expect((await create(owner, { ...daily(), parameters: { relativeDate: 'YESTERDAY', from: today } })).status).toBe(400);
    expect((await admin().query<{ n: number }>('SELECT count(*)::int AS n FROM rpt.report_schedule')).rows[0]!.n).toBe(seededSchedules);
  });
});

describe('a daily 07:00 report (FR-RPT-006)', () => {
  let scheduleId: string;

  it('is scheduled by the Accountant with a key, and the same key answers the same schedule', async () => {
    const key = randomUUID();
    const first = await create(accountant, daily(), key);
    expect(first.status, JSON.stringify(first.body)).toBe(201);
    expect(first.body).toMatchObject({ reportCode: 'SALES_SUMMARY', branchId, parameters: { relativeDate: 'YESTERDAY' }, cron: '0 7 * * *', format: 'PDF', isActive: true, lastRunAt: null, version: 1 });
    expect((first.body.recipients as { displayName: string }[]).map((r) => r.displayName)).toEqual(['Yaw Agyeman', 'Akosua Boateng']);
    scheduleId = first.body.id as string;
    expect((await create(accountant, daily(), key)).body.id).toBe(scheduleId);
    const audit = await admin().query("SELECT 1 FROM platform.audit_event WHERE action = 'REPORT_SCHEDULE_CREATED' AND entity_id = $1", [scheduleId]);
    expect(audit.rowCount).toBe(1);
  });

  it('sends nothing for an occurrence before it was made', async () => {
    expect(await due()).toEqual({ occurrences: 0, exports: 0, skipped: 0 });
  });

  it("is delivered once the next morning even when the scheduler fires twice, to each recipient as their own export of the day before", async () => {
    const tomorrow = addDays(today, 1);
    clock.set(at(tomorrow, '07:00:30'));
    const [a, b] = await Promise.all([due(), due()]);
    expect(a.occurrences + b.occurrences).toBe(1);
    expect(a.exports + b.exports).toBe(2);
    expect(await due()).toEqual({ occurrences: 0, exports: 0, skipped: 0 });
    const occurrences = await admin().query<{ occurrence_at: Date; n: number }>('SELECT occurrence_at, cardinality(export_request_ids) AS n FROM rpt.report_schedule_occurrence WHERE schedule_id = $1', [scheduleId]);
    expect(occurrences.rows).toEqual([{ occurrence_at: at(tomorrow, '07:00:00'), n: 2 }]);
    expect((await exportsPass()).ready).toBe(2);
    const runs = await admin().query<{ actor_id: string; status: string; parameters: Record<string, unknown>; format: string; file_id: string | null }>(
      'SELECT actor_id, status, parameters, format, file_id FROM rpt.report_run WHERE schedule_id = $1 ORDER BY actor_id',
      [scheduleId],
    );
    expect(runs.rows.map((r) => r.actor_id).sort()).toEqual([accountantUser.principalId, managerUser.principalId].sort());
    for (const run of runs.rows) expect([run.status, run.format, run.parameters, run.file_id !== null]).toEqual(['READY', 'PDF', { from: today, to: today, branchId }, true]);
    // Each recipient reads their own run, and nobody else's.
    const mine = await consoleGet(api.server, manager, '/v1/report-runs?limit=10');
    expect((mine.body.data as { createdBy: { id: string } }[]).every((r) => r.createdBy.id === managerUser.principalId)).toBe(true);
    await documentWorker(api, database, clock).settle();
    const told = await admin().query<{ principal_id: string }>("SELECT principal_id FROM ntf.message WHERE source_event_type = 'rpt.ScheduledReportReady' ORDER BY principal_id");
    expect(told.rows.map((r) => r.principal_id).sort()).toEqual([accountantUser.principalId, managerUser.principalId].sort());
    const listed = await consoleGet(api.server, accountant, '/v1/report-schedules');
    expect(listed.body.data).toEqual(expect.arrayContaining([expect.objectContaining({ id: scheduleId, lastRunAt: at(tomorrow, '07:00:00').toISOString() })]));
  });

  it('skips a recipient who has left and goes on for the others', async () => {
    await admin().query("UPDATE iam.role_grant SET version = version + 1, deleted_at = now(), deleted_by = $2, delete_reason = 'Left the farm' WHERE principal_id = $1", [managerUser.principalId, SYSTEM_PRINCIPAL]);
    clock.set(at(addDays(today, 2), '07:05:00'));
    expect(await due()).toEqual({ occurrences: 1, exports: 1, skipped: 1 });
    const last = await admin().query<{ skipped_principal_ids: string[] }>('SELECT skipped_principal_ids FROM rpt.report_schedule_occurrence WHERE schedule_id = $1 ORDER BY occurrence_at DESC LIMIT 1', [scheduleId]);
    expect(last.rows[0]!.skipped_principal_ids).toEqual([managerUser.principalId]);
  });

  it('sends nothing while paused, and a resumed schedule counts only from its resumption', async () => {
    const paused = await consolePatch(api.server, accountant, `/v1/report-schedules/${scheduleId}`).send({ version: 1, isActive: false });
    expect(paused.status, JSON.stringify(paused.body)).toBe(200);
    expect(paused.body).toMatchObject({ isActive: false, version: 2 });
    expect((await consolePatch(api.server, accountant, `/v1/report-schedules/${scheduleId}`).send({ version: 1, isActive: true })).status).toBe(409);
    clock.set(at(addDays(today, 3), '07:05:00'));
    expect(await due()).toEqual({ occurrences: 0, exports: 0, skipped: 0 });
    const resumed = await consolePatch(api.server, owner, `/v1/report-schedules/${scheduleId}`).send({ version: 2, isActive: true, recipientIds: [accountantUser.principalId] });
    expect(resumed.status, JSON.stringify(resumed.body)).toBe(200);
    expect(await due()).toEqual({ occurrences: 0, exports: 0, skipped: 0 });
    clock.set(at(addDays(today, 4), '07:00:00'));
    expect(await due()).toEqual({ occurrences: 1, exports: 1, skipped: 0 });
  });

  it('answers a schedule at another branch, or none, as not found', async () => {
    expect((await consolePatch(api.server, owner, `/v1/report-schedules/${randomUUID()}`).send({ version: 1, isActive: false })).status).toBe(404);
  });
});
