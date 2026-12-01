import { createHash, randomUUID } from 'node:crypto';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ExceptionSweep } from '../../../src/modules/rpt';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { UnitOfWork } from '../../../src/platform/database/unit-of-work';
import { readSheet } from '../../../src/platform/spreadsheet/spreadsheet';
import { FileStore } from '../../../src/platform/storage/file-store';
import { OBJECT_STORAGE, type ObjectStorage } from '../../../src/platform/storage/object-storage';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { ledgerIds, postManualJournal, stepUp, type TotpSession } from '../../support/fin';
import { consoleGet, consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type RoleCode, type TestSession } from '../../support/iam';
import { startTestApp, TEST_ORIGIN, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The accounting export (B12 continued 15, FR-API-012, ADR-0114, A-442 to A-444), on the seeded farm: a LOCKED period's
 * journals exported through the accounting export port as CSV_GENERIC_JOURNAL, read from FIN's published views; the
 * file's debits and credits equal each other and the trial balance for the period, proved against a hand total of
 * journals entered here; asking twice answers the same export; every export audited with its row count and on the
 * daily exception report as BULK_EXPORT (abuse cases 9 and 83); the wrong role, a stale step-up and a branch not held
 * refused; an open period refused; the table insert-only.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TotpSession;
let accountant: TotpSession;
let otherAccountant: TotpSession;
let otherAccountantId: string;
let branchId: string;
let testBranchId: string;
const wrong = new Map<RoleCode, TestSession>();
/** The period the hand-total journals are dated in: the latest one that has ended and that the seed left empty. */
let handPeriod: { id: string; start: string; end: string; year: number; month: number };

const admin = () => database.pool('admin');
const get = (session: TestSession, path: string) => consoleGet(api.server, session, `/v1${path}`);
const post = (session: TestSession, path: string, body: object, key: string = randomUUID()) => consolePost(api.server, session, `/v1${path}`, key).send(body);
const exportOf = (session: TestSession, body: object, key?: string) => post(session, '/accounting-exports', body, key);
const exportRows = async () => (await admin().query<{ n: number }>('SELECT count(*)::int AS n FROM api.accounting_export')).rows[0]!.n;

/** The stored file's bytes as the object store holds them (the scanner has not run here, so the file is PENDING). */
async function fileBytes(fileId: string): Promise<Buffer> {
  const record = await api.app.get(UnitOfWork).run({ isolation: 'read committed' }, (tx) => api.app.get(FileStore).find(tx, fileId));
  expect(record).toMatchObject({ purpose: 'EXPORT', classification: 'CONFIDENTIAL', ownerModule: 'api', contentType: 'text/csv' });
  return api.app.get<ObjectStorage>(OBJECT_STORAGE).get(record!.bucket, record!.objectKey);
}

/** Access tokens last ten minutes: every session refreshed as each test begins. */
async function refreshAll(): Promise<void> {
  for (const session of [owner, accountant, otherAccountant, ...wrong.values()]) {
    const refreshed = await request(api.server).post('/v1/auth/refresh').set('Cookie', session.jar.header()).set('Origin', TEST_ORIGIN);
    expect(refreshed.status).toBe(200);
    session.jar.store(refreshed.headers['set-cookie']);
  }
}

/** A cell of cedis to the pesewa ("12500.05") as integer pesewas, by string, never through a float. */
const pesewas = (cell: string): bigint => {
  const [cedis, pp] = cell.split('.');
  expect(pp).toHaveLength(2);
  return BigInt(cedis!) * 100n + BigInt(pp!);
};

/** The file's rows under its header, read back with the platform's CSV reader, and its debit and credit columns summed. */
function parse(bytes: Buffer): { header: string[]; rows: string[][]; debit: bigint; credit: bigint } {
  expect(bytes.toString('utf8').startsWith('\uFEFF')).toBe(true);
  expect(bytes.toString('utf8').endsWith('\r\n')).toBe(true);
  const [header, ...rows] = readSheet(bytes, 'text/csv', 100_000);
  const debit = rows.reduce((sum, r) => sum + pesewas(r[8]!), 0n);
  const credit = rows.reduce((sum, r) => sum + pesewas(r[9]!), 0n);
  return { header: header!, rows, debit, credit };
}

const lock = async (periodId: string) => {
  await stepUp(api.server, accountant, clock);
  const locked = await post(accountant, `/finance/periods/${periodId}/lock`, {});
  expect(locked.status, JSON.stringify(locked.body)).toBe(200);
};

const trialBalance = async (session: TestSession, from: string, to: string, branch?: string) => {
  const tb = await get(session, `/finance/trial-balance?from=${from}&to=${to}&limit=100${branch === undefined ? '' : `&branchId=${branch}`}`);
  expect(tb.status, JSON.stringify(tb.body)).toBe(200);
  return { debit: BigInt(tb.body.totalDebitPesewas as number), credit: BigInt(tb.body.totalCreditPesewas as number) };
};

const sweep = () => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ExceptionSweep).run());

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  const branches = new Map((await admin().query<{ code: string; id: string }>('SELECT code, id FROM mdm.branch')).rows.map((r) => [r.code, r.id] as const));
  branchId = branches.get('DDW')!;
  testBranchId = branches.get('TST')!;
  const everyBranch = [...branches.values()];
  const now = () => clock.now();
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Kwabena Owusu', grants: everyBranch.map((b) => ({ role: 'OWNER' as const, branchId: b })) }), now);
  accountant = await enrolAndLogin(api.server, await createUser(database, { name: 'Efua Asante', grants: everyBranch.map((b) => ({ role: 'ACCOUNTANT' as const, branchId: b })) }), now);
  const other = await createUser(database, { name: 'Yaw Darko', grants: [{ role: 'ACCOUNTANT', branchId: testBranchId }] });
  otherAccountantId = other.principalId;
  otherAccountant = await enrolAndLogin(api.server, other, now);
  for (const role of ['MANAGER', 'STOREKEEPER', 'CASHIER', 'SALES', 'FARM_HAND', 'DRIVER'] as const) {
    const user = await createUser(database, { name: `Staff ${role.toLowerCase()}`, grants: [{ role, branchId }] });
    wrong.set(role, role === 'MANAGER' ? await enrolAndLogin(api.server, user, now) : await login(api.server, user));
  }
  const today = toBusinessDate(clock.now());
  const found = (
    await admin().query<{ id: string; start: string; end: string; year: number; month: number }>(
      `SELECT p.id, p.start_date::text AS start, p.end_date::text AS "end", p.fiscal_year AS year, p.period_no AS month
         FROM fin.accounting_period p
        WHERE p.end_date < $1::date AND p.status = 'OPEN' AND NOT EXISTS (SELECT 1 FROM fin.journal_entry e WHERE e.period_id = p.id)
        ORDER BY p.end_date DESC LIMIT 1`,
      [today],
    )
  ).rows[0];
  expect(found, 'an ended period the seed left empty').toBeDefined();
  handPeriod = found!;
});

beforeEach(async () => {
  await refreshAll();
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('the accounting export ties to the trial balance to the pesewa (FR-API-012)', () => {
  it('exports balanced journals idempotently', async () => {
    const ledger = await ledgerIds(database);
    const on = (day: number) => `${handPeriod.start.slice(0, 8)}${String(day).padStart(2, '0')}`;
    const people = { maker: accountant, checker: owner };
    // Three journals entered by hand: GHS 12,500.00 + GHS 375.05 + GHS 9,999.99 = GHS 22,875.04 on each side.
    await postManualJournal(api.server, clock, people, { postingDate: on(3), description: 'Cold room compressor repaired', lines: [
      { accountId: ledger.account('6300'), side: 'D', amountPesewas: 1_250_000 },
      { accountId: ledger.account('1010'), side: 'C', amountPesewas: 1_250_000 },
    ] });
    await postManualJournal(api.server, clock, people, { postingDate: on(14), description: 'Eggs sold at the gate', lines: [
      { accountId: ledger.account('1010'), side: 'D', amountPesewas: 37_505 },
      { accountId: ledger.account('4000'), side: 'C', amountPesewas: 37_505 },
    ] });
    await postManualJournal(api.server, clock, people, { postingDate: on(27), description: 'Feed delivered', lines: [
      { accountId: ledger.account('6300'), side: 'D', amountPesewas: 999_999 },
      { accountId: ledger.account('1010'), side: 'C', amountPesewas: 999_999 },
    ] });
    const HAND_TOTAL = 1_250_000n + 37_505n + 999_999n;
    expect(HAND_TOTAL).toBe(2_287_504n);
    await lock(handPeriod.id);

    await stepUp(api.server, accountant, clock);
    const key = randomUUID();
    const first = await exportOf(accountant, { periodId: handPeriod.id, format: 'CSV_GENERIC_JOURNAL' }, key);
    expect(first.status, JSON.stringify(first.body)).toBe(201);
    const month = String(handPeriod.month).padStart(2, '0');
    expect(first.body).toMatchObject({
      branch: null,
      period: { id: handPeriod.id, fiscalYear: handPeriod.year, periodNo: handPeriod.month },
      format: 'CSV_GENERIC_JOURNAL',
      entriesCount: 6,
      file: { originalName: `journal-${String(handPeriod.year)}-${month}.csv`, contentType: 'text/csv' },
      actor: { displayName: 'Efua Asante' },
    });

    const bytes = await fileBytes(first.body.file.id as string);
    expect(first.body.contentHash).toBe(`sha256:${createHash('sha256').update(bytes).digest('hex')}`);
    const file = parse(bytes);
    expect(file.header).toEqual(['entry_no', 'posting_date', 'entry_kind', 'event_code', 'line_no', 'account_code', 'account_name', 'branch_code', 'debit', 'credit', 'currency']);
    expect(file.rows).toHaveLength(6);
    // The hand total, the file's totals and the trial balance for the period: one figure, to the pesewa.
    expect(file.debit).toBe(HAND_TOTAL);
    expect(file.credit).toBe(HAND_TOTAL);
    expect(await trialBalance(accountant, handPeriod.start, handPeriod.end)).toEqual({ debit: HAND_TOTAL, credit: HAND_TOTAL });
    expect(file.rows.map((r) => [r[1], r[5], r[7], r[8], r[9], r[10]])).toEqual([
      [on(3), '6300', 'DDW', '12500.00', '0.00', 'GHS'],
      [on(3), '1010', 'DDW', '0.00', '12500.00', 'GHS'],
      [on(14), '1010', 'DDW', '375.05', '0.00', 'GHS'],
      [on(14), '4000', 'DDW', '0.00', '375.05', 'GHS'],
      [on(27), '6300', 'DDW', '9999.99', '0.00', 'GHS'],
      [on(27), '1010', 'DDW', '0.00', '9999.99', 'GHS'],
    ]);
    // Nothing names a person or the journal's own words: no description, memo or party.
    expect(bytes.toString('utf8')).not.toMatch(/Cold room|Eggs sold|Feed delivered|Efua|Kwabena/);

    // Running it twice returns the same export: same id, file and hash; a replay of the key answers the same body.
    await stepUp(api.server, owner, clock);
    const again = await exportOf(owner, { periodId: handPeriod.id, format: 'CSV_GENERIC_JOURNAL' });
    expect(again.status, JSON.stringify(again.body)).toBe(201);
    expect(again.body).toEqual(first.body);
    const replay = await exportOf(accountant, { periodId: handPeriod.id, format: 'CSV_GENERIC_JOURNAL' }, key);
    expect(replay.status).toBe(201);
    expect(replay.body).toEqual(first.body);
    expect(await exportRows()).toBe(1);

    // Audited with its row count, each time it was handed out.
    const audits = (await admin().query("SELECT actor_id FROM platform.audit_event WHERE module = 'api' AND action = 'EXPORT' AND entity_id = $1 ORDER BY occurred_at", [first.body.id])).rows;
    expect(audits).toHaveLength(2);
  });

  it('exports one branch alone, tying to that branch\'s trial balance, as an export of its own', async () => {
    await stepUp(api.server, accountant, clock);
    const response = await exportOf(accountant, { periodId: handPeriod.id, format: 'CSV_GENERIC_JOURNAL', branchId });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect(response.body).toMatchObject({ branch: { id: branchId, code: 'DDW' }, entriesCount: 6, file: { originalName: `journal-${String(handPeriod.year)}-${String(handPeriod.month).padStart(2, '0')}-DDW.csv` } });
    const file = parse(await fileBytes(response.body.file.id as string));
    expect(await trialBalance(accountant, handPeriod.start, handPeriod.end, branchId)).toEqual({ debit: file.debit, credit: file.credit });
    expect(file.debit).toBe(2_287_504n);
    expect(await exportRows()).toBe(2);
  });

  it('lists exports newest first, each only to a reader holding every branch it names', async () => {
    const listed = await get(accountant, '/accounting-exports?limit=1');
    expect(listed.status).toBe(200);
    expect(listed.body.data).toHaveLength(1);
    expect(listed.body.data[0]).toMatchObject({ branch: { code: 'DDW' } });
    expect(listed.body.page.hasMore).toBe(true);
    const next = await get(accountant, `/accounting-exports?limit=1&cursor=${encodeURIComponent(listed.body.page.nextCursor as string)}`);
    expect(next.body.data[0]).toMatchObject({ branch: null, entriesCount: 6 });
    expect(next.body.page).toMatchObject({ hasMore: false, nextCursor: null });
    const blind = await get(otherAccountant, '/accounting-exports');
    expect(blind.status).toBe(200);
    expect(blind.body.data).toEqual([]);
  });
});

describe('who may export the ledger, and what (abuse case 83)', () => {
  it('refuses every role but the Owner and the Accountant on both operations, and writes nothing', async () => {
    const before = await exportRows();
    for (const [role, session] of wrong) {
      if (role === 'MANAGER') await stepUp(api.server, session as TotpSession, clock);
      expect((await get(session, '/accounting-exports')).status, role).toBe(403);
      expect((await exportOf(session, { periodId: handPeriod.id, format: 'CSV_GENERIC_JOURNAL' })).status, role).toBe(403);
    }
    expect(await exportRows()).toBe(before);
  });

  it('refuses an export without a fresh step-up', async () => {
    clock.advanceBy(301_000);
    const stale = await exportOf(accountant, { periodId: handPeriod.id, format: 'CSV_GENERIC_JOURNAL', branchId });
    expect(stale.status).toBe(403);
    expect(stale.body.error.code).toBe('STEP_UP_REQUIRED');
  });

  it('refuses a branch the exporter does not hold, named or among the period\'s lines, and audits the refusal', async () => {
    await stepUp(api.server, otherAccountant, clock);
    const before = await exportRows();
    expect((await exportOf(otherAccountant, { periodId: handPeriod.id, format: 'CSV_GENERIC_JOURNAL', branchId })).status).toBe(403);
    // Every branch here is the test branch's, which it holds, but the period's lines are all at DDW.
    expect((await exportOf(otherAccountant, { periodId: handPeriod.id, format: 'CSV_GENERIC_JOURNAL' })).status).toBe(403);
    expect(await exportRows()).toBe(before);
    const refusals = (await admin().query("SELECT metadata FROM platform.audit_event WHERE action = 'AUTHORISATION_FAILURE' AND actor_id = $1 AND metadata->>'permission' = 'api.accounting_export.create'", [otherAccountantId])).rows;
    expect(refusals.length).toBe(2);
  });

  it('refuses an open period and an unknown one, naming the rule', async () => {
    await stepUp(api.server, accountant, clock);
    const open = (await admin().query<{ id: string }>("SELECT id FROM fin.accounting_period WHERE status = 'OPEN' AND start_date <= $1::date AND end_date >= $1::date", [toBusinessDate(clock.now())])).rows[0]!;
    const refused = await exportOf(accountant, { periodId: open.id, format: 'CSV_GENERIC_JOURNAL' });
    expect(refused.status).toBe(422);
    expect(refused.body.error).toMatchObject({ code: 'ACCOUNTING_EXPORT_INVALID', details: [{ code: 'PERIOD_NOT_LOCKED' }] });
    const unknown = await exportOf(accountant, { periodId: randomUUID(), format: 'CSV_GENERIC_JOURNAL' });
    expect(unknown.status).toBe(422);
    expect(unknown.body.error.details).toEqual([expect.objectContaining({ code: 'PERIOD_UNKNOWN' })]);
    expect((await exportOf(accountant, { periodId: open.id, format: 'XLSX' })).status).toBe(400);
  });

  it('puts every export on the Owner\'s daily exception report as BULK_EXPORT with its row count (abuse cases 9 and 83)', async () => {
    await sweep();
    const items = (
      await admin().query("SELECT kind, source_kind, severity, abuse_cases, details, subject_doc_type FROM rpt.exception_item WHERE details->>'module' = 'api' AND kind = 'BULK_EXPORT' ORDER BY raised_at")
    ).rows;
    expect(items).toHaveLength(3);
    for (const item of items) {
      expect(item).toMatchObject({ kind: 'BULK_EXPORT', source_kind: 'BULK', severity: 'REVIEW', abuse_cases: [9, 83], details: { entity: 'ACCOUNTING_EXPORT', rowCount: 6, bulk: true, format: 'CSV_GENERIC_JOURNAL' } });
    }
    const report = await get(owner, `/exceptions/daily-report?date=${toBusinessDate(clock.now())}`);
    expect(report.status).toBe(200);
    const cases = new Set((report.body.items as { abuseCases: number[] }[]).flatMap((i) => i.abuseCases));
    expect(cases.has(83)).toBe(true);
  });
});

describe('the seeded trading period, exported once locked', () => {
  it('ties a real period of the seeded farm to its trial balance and to the journal lines summed in SQL', async () => {
    const today = toBusinessDate(clock.now());
    const period = (await admin().query<{ id: string; start: string; end: string }>("SELECT id, start_date::text AS start, end_date::text AS \"end\" FROM fin.accounting_period WHERE start_date <= $1::date AND end_date >= $1::date", [today])).rows[0]!;
    const sql = (await admin().query<{ d: string; c: string; n: number }>(
      "SELECT COALESCE(sum(l.amount_pesewas) FILTER (WHERE l.side = 'D'), 0)::text AS d, COALESCE(sum(l.amount_pesewas) FILTER (WHERE l.side = 'C'), 0)::text AS c, count(*)::int AS n FROM fin.journal_line l JOIN fin.journal_entry e ON e.id = l.journal_entry_id WHERE e.period_id = $1",
      [period.id],
    )).rows[0]!;
    expect(sql.n).toBeGreaterThan(20);
    await lock(period.id);
    await stepUp(api.server, accountant, clock);
    const response = await exportOf(accountant, { periodId: period.id, format: 'CSV_GENERIC_JOURNAL' });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect(response.body.entriesCount).toBe(sql.n);
    const file = parse(await fileBytes(response.body.file.id as string));
    expect(file.rows).toHaveLength(sql.n);
    expect(file.debit).toBe(BigInt(sql.d));
    expect(file.credit).toBe(BigInt(sql.c));
    expect(file.debit).toBe(file.credit);
    expect(await trialBalance(accountant, period.start, period.end)).toEqual({ debit: file.debit, credit: file.credit });
  });
});

describe('the export is insert-only, one per period version (api.accounting_export, LEDGER)', () => {
  it('refuses to change or remove an export, even to the application', async () => {
    const app = database.pool('app');
    await expect(app.query('UPDATE api.accounting_export SET entries_count = entries_count + 1')).rejects.toThrow();
    await expect(app.query('DELETE FROM api.accounting_export')).rejects.toThrow();
  });

  it('refuses a second export of the same period, scope, format and version, and a farm-wide one that does not balance', async () => {
    const row = (await admin().query('SELECT * FROM api.accounting_export WHERE branch_id IS NULL ORDER BY id LIMIT 1')).rows[0];
    const copy = { ...row, id: randomUUID() };
    const insert = (r: Record<string, unknown>) =>
      admin().query(
        `INSERT INTO api.accounting_export (id, branch_id, branch_ids, period_ref, period_version, format, entries_count, debit_total_pesewas, credit_total_pesewas, file_id, content_hash, recorded_at, actor_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [r.id, r.branch_id, r.branch_ids, r.period_ref, r.period_version, r.format, r.entries_count, r.debit_total_pesewas, r.credit_total_pesewas, r.file_id, r.content_hash, r.recorded_at, r.actor_id],
      );
    await expect(insert(copy)).rejects.toMatchObject({ constraint: 'uq_accounting_export_version' });
    await expect(insert({ ...copy, period_version: Number(row.period_version) + 1, credit_total_pesewas: BigInt(row.credit_total_pesewas as string) + 1n })).rejects.toMatchObject({ constraint: 'ck_accounting_export_balanced' });
  });
});
