import { randomUUID } from 'node:crypto';
import { ManualClock, Money, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ReportExports } from '../../../src/modules/rpt/application/report-exports';
import { ReportSchedules } from '../../../src/modules/rpt/application/report-schedules';
import { addDays } from '../../../src/modules/rpt/domain/dashboard';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { readXlsx } from '../../../src/platform/spreadsheet/xlsx';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { documentWorker } from '../../support/documents';
import { consoleGet, consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type RoleCode, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The VAT return and the statement and exception exports (B12 continued 10, CR-061, CR-062 point 1, ADR-0109, A-421,
 * A-422) on the seeded farm with its trading day: the VAT return tied to the ledger's tax accounts to the pesewa, levy
 * by levy; the profit and loss, balance sheet and trial balance files stating exactly what getProfitAndLoss,
 * getBalanceSheet and getTrialBalance state; the daily exception report's file its items and count lines as
 * getDailyExceptionReport answers them to the same reader; each made by the worker as PDF and XLSX; the exports never
 * on screen; every role without the report's own permission refused.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession;
let manager: TestSession;
let accountant: TestSession;
let accountantId: string;
const wrong = new Map<string, TestSession>();
let branchId: string;
let today: string;
let from: string;
const admin = () => database.pool('admin');

const FINANCE = ['VAT_RETURN', 'PROFIT_AND_LOSS', 'BALANCE_SHEET', 'TRIAL_BALANCE'] as const;
const EXPORTS_ONLY = ['PROFIT_AND_LOSS', 'BALANCE_SHEET', 'TRIAL_BALANCE', 'DAILY_EXCEPTIONS'] as const;
type Code = (typeof FINANCE)[number] | 'DAILY_EXCEPTIONS';
const run = (session: TestSession, code: string, body: object, key = randomUUID()) => consolePost(api.server, session, `/v1/reports/${code}/run`, key).send(body);
const exports = () => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ReportExports).run());
const parametersOf = (code: Code) =>
  code === 'BALANCE_SHEET' ? { asOf: today, branchId } : code === 'DAILY_EXCEPTIONS' ? { date: today, branchId } : { from, to: today, branchId };
const cedis = (pesewas: number) => Money.fromJsonInteger(pesewas).toDecimalString();

/** The worker's file of an export the session asks for, as rows of text, its header first. */
async function file(session: TestSession, code: Code, format: 'PDF' | 'XLSX'): Promise<{ readonly rows: string[][]; readonly bytes: Buffer; readonly rowCount: number }> {
  const queued = await run(session, code, { parameters: parametersOf(code), format });
  expect(queued.status, `${code} ${format} ${JSON.stringify(queued.body)}`).toBe(202);
  expect(await exports(), `${code} ${format}`).toEqual({ ready: 1, failed: 0 });
  const done = await consoleGet(api.server, session, `/v1/report-runs/${queued.body.id as string}`);
  expect(done.body, `${code} ${format}`).toMatchObject({ status: 'READY', format });
  const bytes = Buffer.from(await (await fetch(done.body.file.url as string)).arrayBuffer());
  return { rows: format === 'XLSX' ? readXlsx(bytes, 2_000) : [], bytes, rowCount: done.body.rowCount as number };
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true }));
  await documentWorker(api, database, clock).settle();
  today = toBusinessDate(clock.now());
  from = addDays(today, -30);
  branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  const now = () => clock.now();
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }] }), now);
  manager = await enrolAndLogin(api.server, await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] }), now);
  const accountantUser = await createUser(database, { name: 'Yaw Agyeman', grants: [{ role: 'ACCOUNTANT', branchId }] });
  accountantId = accountantUser.principalId;
  accountant = await enrolAndLogin(api.server, accountantUser, now);
  for (const role of ['STOREKEEPER', 'CASHIER', 'SALES', 'DRIVER', 'FARM_HAND'] as const satisfies readonly RoleCode[]) {
    wrong.set(role, await login(api.server, await createUser(database, { name: `Wrong ${role.toLowerCase()}`, grants: [{ role, branchId }] })));
  }
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('who runs them, and how', () => {
  it('lists the four ledger reports to the Owner and the Accountant, the exception export to the Manager too, with their formats', async () => {
    const listed = async (session: TestSession) => new Map(((await consoleGet(api.server, session, '/v1/reports?limit=100')).body.data as { code: string; formats: string[] }[]).map((d) => [d.code, d.formats]));
    for (const session of [owner, accountant]) {
      const definitions = await listed(session);
      expect(definitions.get('VAT_RETURN')).toEqual(['SCREEN', 'PDF', 'XLSX']);
      for (const code of EXPORTS_ONLY) expect(definitions.get(code), code).toEqual(['PDF', 'XLSX']);
    }
    const byManager = await listed(manager);
    expect(byManager.get('DAILY_EXCEPTIONS')).toEqual(['PDF', 'XLSX']);
    for (const code of FINANCE) expect(byManager.has(code), code).toBe(false);
  });

  it('refuses the Manager the ledger’s figures, and every role without the report’s permission each of the five', async () => {
    for (const code of FINANCE) expect((await run(manager, code, { parameters: parametersOf(code), format: 'XLSX' })).status, code).toBe(403);
    for (const code of [...FINANCE, 'DAILY_EXCEPTIONS'] as const) {
      for (const [role, session] of wrong) expect((await run(session, code, { parameters: parametersOf(code), format: 'XLSX' })).status, `${code} ${role}`).toBe(403);
    }
  });

  it('answers the four exports as files only: on screen is 400 at /format, nothing recorded', async () => {
    const before = (await admin().query<{ n: number }>('SELECT count(*)::int AS n FROM rpt.report_run')).rows[0]!.n;
    for (const code of EXPORTS_ONLY) {
      const response = await run(owner, code, { parameters: parametersOf(code), format: 'SCREEN' });
      expect(response.status, code).toBe(400);
      expect(response.body.error.details, code).toEqual([expect.objectContaining({ field: '/format' })]);
    }
    expect((await admin().query<{ n: number }>('SELECT count(*)::int AS n FROM rpt.report_run')).rows[0]!.n).toBe(before);
  });

  it('reads each export’s parameters as its operation does', async () => {
    const backwards = await run(owner, 'TRIAL_BALANCE', { parameters: { from: today, to: from }, format: 'XLSX' });
    expect(backwards.status).toBe(422);
    expect(backwards.body.error.details).toEqual([expect.objectContaining({ code: 'FROM_AFTER_TO' })]);
    expect((await run(owner, 'BALANCE_SHEET', { parameters: { to: today }, format: 'PDF' })).status).toBe(400);
    expect((await run(owner, 'DAILY_EXCEPTIONS', { parameters: { from: today, to: today }, format: 'PDF' })).status).toBe(400);
    const year = await run(accountant, 'PROFIT_AND_LOSS', { parameters: { from: addDays(today, -364), to: today }, format: 'PDF' });
    expect(year.status, JSON.stringify(year.body)).toBe(202);
    expect(await exports()).toEqual({ ready: 1, failed: 0 });
  });
});

describe('the VAT return, tied to the ledger’s tax accounts', () => {
  it('states each levy’s output and input tax as the journal lines against it on 2100 and 1400 sum, to the pesewa', async () => {
    const response = await run(accountant, 'VAT_RETURN', { parameters: parametersOf('VAT_RETURN'), format: 'SCREEN' });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const result = response.body.result as { columns: { key: string }[]; rows: Record<string, string | number | null>[]; totals: Record<string, string | number> };
    expect(result.rows.slice(0, 3).map((r) => r['levy'])).toEqual(['VAT', 'NHIL', 'GETFUND']);
    const ledger = await admin().query<{ code: string; output: string; credited: string; input: string; reversed: string }>(
      `SELECT lv.code,
              COALESCE(sum(l.amount_pesewas) FILTER (WHERE a.code = '2100' AND l.side = 'C'), 0)::text AS output,
              COALESCE(sum(l.amount_pesewas) FILTER (WHERE a.code = '2100' AND l.side = 'D'), 0)::text AS credited,
              COALESCE(sum(l.amount_pesewas) FILTER (WHERE a.code = '1400' AND l.side = 'D'), 0)::text AS input,
              COALESCE(sum(l.amount_pesewas) FILTER (WHERE a.code = '1400' AND l.side = 'C'), 0)::text AS reversed
         FROM mdm.tax_levy lv
         LEFT JOIN fin.subledger_party s ON s.kind = 'TAX_LEVY' AND s.ref_id = lv.id
         LEFT JOIN fin.journal_line l ON l.subledger_party_id = s.id AND l.branch_id = $3 AND l.posting_date BETWEEN $1::date AND $2::date
         LEFT JOIN fin.account a ON a.id = l.account_id
        GROUP BY lv.code`,
      [from, today, branchId],
    );
    let output = 0n;
    for (const levy of ledger.rows) {
      const row = result.rows.find((r) => r['levy'] === levy.code)!;
      expect([row['outputTaxPesewas'], row['outputCreditedPesewas'], row['inputTaxPesewas'], row['inputReversedPesewas']], levy.code).toEqual([levy.output, levy.credited, levy.input, levy.reversed].map(Number));
      const net = BigInt(levy.output) - BigInt(levy.credited) - (BigInt(levy.input) - BigInt(levy.reversed));
      expect(row['netDuePesewas'], levy.code).toBe(Number(net < 0n ? -net : net));
      output += BigInt(levy.output);
    }
    expect(output).toBeGreaterThan(0n);
    // The whole movement on 2100 and 1400 in the period, as the trial balance states it: nothing but postings moved them.
    const manual = await admin().query<{ n: number }>(
      "SELECT count(*)::int AS n FROM fin.journal_line l JOIN fin.journal_entry e ON e.id = l.journal_entry_id JOIN fin.account a ON a.id = l.account_id WHERE a.code IN ('2100', '1400') AND e.kind NOT IN ('AUTO', 'REVERSAL')",
    );
    expect(manual.rows[0]!.n).toBe(0);
    const tb = await consoleGet(api.server, accountant, `/v1/finance/trial-balance?from=${from}&to=${today}&branchId=${branchId}&limit=100`);
    const account = (code: string) => (tb.body.data as { account: { code: string }; periodDebitPesewas: number; periodCreditPesewas: number }[]).find((r) => r.account.code === code)!;
    expect(result.totals['outputTaxPesewas']).toBe(account('2100').periodCreditPesewas);
    expect(result.totals['outputCreditedPesewas']).toBe(account('2100').periodDebitPesewas);
    expect(result.totals['inputTaxPesewas']).toBe(account('1400')?.periodDebitPesewas ?? 0);
  });

  it('takes the taxable base from the issued documents’ lines the levy taxed, a line once in the total', async () => {
    const result = (await run(owner, 'VAT_RETURN', { parameters: parametersOf('VAT_RETURN'), format: 'SCREEN' })).body.result as { rows: Record<string, number | string | null>[]; totals: Record<string, number> };
    const bases = await admin().query<{ code: string; sold: string; credited: string }>(
      `SELECT t.levy_code AS code,
              COALESCE(sum(t.base_pesewas) FILTER (WHERE d.kind <> 'CREDIT_NOTE'), 0)::text AS sold,
              COALESCE(sum(t.base_pesewas) FILTER (WHERE d.kind = 'CREDIT_NOTE'), 0)::text AS credited
         FROM bil.billing_document_line_tax t JOIN bil.billing_document_line l ON l.id = t.billing_document_line_id JOIN bil.billing_document d ON d.id = l.billing_document_id
        WHERE d.status = 'ISSUED' AND d.kind IN ('INVOICE', 'RECEIPT', 'CREDIT_NOTE', 'DEBIT_NOTE') AND t.treatment = 'STANDARD' AND d.branch_id = $3 AND d.issue_date BETWEEN $1::date AND $2::date
        GROUP BY t.levy_code`,
      [from, today, branchId],
    );
    expect(bases.rows.length).toBeGreaterThan(0);
    for (const levy of bases.rows) {
      const row = result.rows.find((r) => r['levy'] === levy.code)!;
      expect([row['taxableBasePesewas'], row['creditedBasePesewas']], levy.code).toEqual([Number(levy.sold), Number(levy.credited)]);
    }
    const vat = result.rows.find((r) => r['levy'] === 'VAT')!;
    expect(result.totals['taxableBasePesewas']).toBeGreaterThanOrEqual(vat['taxableBasePesewas'] as number);
  });
});

describe('the statements as files, their operations’ own figures', () => {
  it('writes the profit and loss and the balance sheet row for row as their screens state them, as XLSX and PDF', async () => {
    const screens = {
      PROFIT_AND_LOSS: await consoleGet(api.server, accountant, `/v1/finance/profit-and-loss?from=${from}&to=${today}&branchId=${branchId}`),
      BALANCE_SHEET: await consoleGet(api.server, accountant, `/v1/finance/balance-sheet?asOf=${today}&branchId=${branchId}`),
    };
    for (const code of ['PROFIT_AND_LOSS', 'BALANCE_SHEET'] as const) {
      const screen = screens[code];
      expect(screen.status, code).toBe(200);
      const expected: string[][] = [];
      for (const section of screen.body.sections as { label: string; rows: { account: { code: string } | null; label: string; amountPesewas: number; isNegative: boolean }[]; totalPesewas: number; totalIsNegative: boolean }[]) {
        for (const row of section.rows) expected.push([section.label, row.account?.code ?? '', row.label, cedis(row.amountPesewas), row.isNegative ? 'Yes' : 'No']);
        expected.push([section.label, '', section.rows.length === 0 ? section.label : `Total ${section.label.toLowerCase()}`, cedis(section.totalPesewas), section.totalIsNegative ? 'Yes' : 'No']);
      }
      // A spreadsheet row ends at its last filled cell: a check's line has no amount.
      for (const check of screen.body.checks as { name: string; passed: boolean }[]) expected.push(['Checks', '', `${check.name}: ${check.passed ? 'passed' : 'failed'}`]);
      const xlsx = await file(accountant, code, 'XLSX');
      expect(xlsx.rows[0], code).toEqual(['Section', 'Account', 'Line', 'Amount (GHS)', 'Negative']);
      expect(xlsx.rows.slice(1), code).toEqual(expected);
      expect(xlsx.rowCount, code).toBe(expected.length);
      expect((await file(accountant, code, 'PDF')).bytes.subarray(0, 5).toString('latin1'), code).toBe('%PDF-');
    }
  });

  it('writes the trial balance’s accounts and totals as getTrialBalance answers them', async () => {
    const screen = await consoleGet(api.server, owner, `/v1/finance/trial-balance?from=${from}&to=${today}&branchId=${branchId}&limit=100`);
    expect(screen.status).toBe(200);
    expect(screen.body.page.hasMore).toBe(false);
    const xlsx = await file(owner, 'TRIAL_BALANCE', 'XLSX');
    const rows = screen.body.data as { account: { code: string; name: string }; type: string; openingDebitPesewas: number; openingCreditPesewas: number; periodDebitPesewas: number; periodCreditPesewas: number; closingDebitPesewas: number; closingCreditPesewas: number }[];
    const body = xlsx.rows.slice(1);
    expect(body.slice(0, rows.length)).toEqual(
      rows.map((r) => [r.account.code, r.account.name, r.type, ...[r.openingDebitPesewas, r.openingCreditPesewas, r.periodDebitPesewas, r.periodCreditPesewas, r.closingDebitPesewas, r.closingCreditPesewas].map(cedis)]),
    );
    const totals = body[rows.length]!;
    expect(totals[0]).toBe('Total');
    expect(totals[5]).toBe(cedis(screen.body.totalDebitPesewas));
    expect(totals[6]).toBe(cedis(screen.body.totalCreditPesewas));
    expect(xlsx.rows.at(-1)).toEqual(['Balanced', screen.body.balanced ? 'Yes' : 'No']);
    expect((await file(owner, 'TRIAL_BALANCE', 'PDF')).bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });
});

describe('the daily exception report as a file', () => {
  it('carries the items and the count lines its reader’s report shows, an investor item only for a reader of the investor books', async () => {
    const key = `test:${randomUUID()}`;
    await admin().query(
      `INSERT INTO rpt.exception_item (id, source_key, exception_date, branch_id, kind, source_kind, abuse_cases, severity, summary, details, raised_at, restricted_to, projected_at)
       VALUES (rpt.exception_item_id($1), $1, $2::date, $3, 'DISTRIBUTION', NULL, '{70}', 'REVIEW', 'Distribution paid to investors', '{}', $4, 'cap.capital.read', $4)`,
      [key, today, branchId, clock.now()],
    );
    for (const [who, session] of [['owner', owner], ['manager', manager]] as const) {
      const report = await consoleGet(api.server, session, `/v1/exceptions/daily-report?date=${today}&branchId=${branchId}`);
      expect(report.status, who).toBe(200);
      const xlsx = await file(session, 'DAILY_EXCEPTIONS', 'XLSX');
      const items = report.body.items as { kind: string; summary: string; amountPesewas: number | null }[];
      const countLines = report.body.countLines as { code: string; count: number }[];
      const lineCount = [...items, ...countLines].length;
      const body = xlsx.rows.slice(1);
      const lines = body.slice(0, lineCount);
      expect(lines.map((l) => [l[0], l[1], l[8]]), who).toEqual([...items.map((i) => ['ITEM', i.kind, i.summary]), ...countLines.map((c) => ['COUNT', c.code, expect.any(String)])]);
      expect(xlsx.rowCount, who).toBe(lineCount);
      expect(items.some((i) => i.kind === 'DISTRIBUTION'), who).toBe(who === 'owner');
      const totals = body[lineCount]!;
      expect(totals[0]).toBe('Total');
      expect(totals[7]).toBe(Money.sum(items.map((i) => Money.fromJsonInteger(i.amountPesewas ?? 0))).toDecimalString());
    }
    expect((await file(manager, 'DAILY_EXCEPTIONS', 'PDF')).bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });
});

describe('each scheduled as the other reports are (ADR-0108)', () => {
  it('makes the Accountant’s daily trial balance and exception report of the day before, once, as their own exports', async () => {
    const schedule = (reportCode: string) =>
      consolePost(api.server, accountant, '/v1/report-schedules', randomUUID()).send({ reportCode, branchId, parameters: { relativeDate: 'YESTERDAY' }, cron: '0 7 * * *', format: 'XLSX', recipientIds: [accountantId] });
    const ids: string[] = [];
    for (const code of ['TRIAL_BALANCE', 'DAILY_EXCEPTIONS', 'VAT_RETURN']) {
      const created = await schedule(code);
      expect(created.status, `${code} ${JSON.stringify(created.body)}`).toBe(201);
      ids.push(created.body.id as string);
    }
    const tomorrow = addDays(today, 1);
    clock.set(new Date(`${tomorrow}T07:00:30Z`));
    await runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ReportSchedules).runDue({ principalId: SYSTEM_PRINCIPAL }));
    for (let pass = await exports(); pass.ready > 0; pass = await exports()) expect(pass.failed).toBe(0);
    const made = await admin().query<{ report_code: string; parameters: Record<string, string>; status: string; actor_id: string }>(
      'SELECT report_code, parameters, status, actor_id FROM rpt.report_run WHERE schedule_id = ANY($1::uuid[]) ORDER BY report_code',
      [ids],
    );
    expect(made.rows).toEqual([
      { report_code: 'DAILY_EXCEPTIONS', parameters: { date: today, branchId }, status: 'READY', actor_id: accountantId },
      { report_code: 'TRIAL_BALANCE', parameters: { from: today, to: today, branchId }, status: 'READY', actor_id: accountantId },
      { report_code: 'VAT_RETURN', parameters: { from: today, to: today, branchId }, status: 'READY', actor_id: accountantId },
    ]);
  });
});
