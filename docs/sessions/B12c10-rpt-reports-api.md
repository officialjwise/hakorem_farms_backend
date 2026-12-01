# B12 continued 10: the dashboard's move, the VAT return and the statement and exception exports (split after them)

Date: 2026-12-01 · Branch `b12c10-rpt-reports-api`, from `main` at `a3a72a0` (#155, B12 continued 9) · Status: **phase split (A-423): the owner dashboard's move, the VAT return and the four statement and exception exports built to their gate; the egg reports and the public API move to B12 continued 11.** The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both B13's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-420 | **The owner dashboard's move, its exceptions and its cache.** The dashboard and its tiles authorise on the application's connection and read on the reporting connection only; `pendingFigures` is empty. `exceptionsToday` counts the day's exception items the reader would see in the report (`rpt.exceptions.read` for the whole branch; an investor item only with `cap.capital.read`; 0 where they read none); `alerts` are those nobody reviewed that are `URGENT` or `REVIEW`, urgent first then newest, at most five, each linking `/exceptions?date=<date>`. The answer is kept `DASHBOARD_CACHE_SECONDS` (default 30; 0 in tests) per question, never per person, every request authorised first. Budget: one request, a cold answer on the seeded farm within 3 s in the integration test; NFR-001's p95 is B13's k6 run. | Owner |
| A-421 | **The VAT return.** One row per levy (VAT, NHIL, GETFund); `fin.report.read` (the Owner and the Accountant). Tax figures are the ledger's own lines against the levy on the accounts that break down by levy (output 2100, input 1400) from the postings' entries (`AUTO`, `REVERSAL`); a manual, opening or closing journal there (paying the tax over) is left out. Every figure without a sign: charged and credited, reclaimed and reversed; the net due beside `netDueDirection`. Base: standard-rated base of issued invoices', receipts' and debit notes' levy rows, credit notes apart; rate the one charged (none when none or several). Totals count a line's base once; zero-rated and exempt apart. | Accountant |
| A-422 | **The statement and exception exports.** Files only (PDF, XLSX; SCREEN 400 at `/format`), their operations' parameters and figures: FIN's own `profitAndLoss`, `balanceSheet`, `trialBalance` over the published ledger, read as FIN reads it; the exception report's own composition. Statements need `fin.report.read`, the exception export `rpt.exceptions.read`. A file covers the whole branches its reader holds (where a screen without a branch reads the whole ledger; the same for a reader of every branch). Amounts without a sign, `isNegative` beside; checks as lines; the exception file's investor items only for a reader of the investor books, decided again when the file is made. | Owner |
| A-423 | **The split.** Built and merged here: A-420 to A-422. Moved unchanged to **B12 continued 11** (`b12c11-rpt-eggs-api`, before B09r): the egg reports (CR-060) and the public API, with a split point between them. | Parent session |

A-299 and A-424 to A-429 are unused and stay with lane B's block.

**ADR conflicts: none. No stop.** **ADR-0109** (new, Proposed): the VAT return and the statement exports read FIN's published ledger views on the reporting connection and apply FIN's own pure rules (ADR-0107's pattern, which keeps ADR-0106 whole); the exception export reuses the report's own composition; the dashboard reads on the reporting connection. **Contract 2.57.0, minor**: no field, parameter or status of an implemented operation removed, renamed or retyped; no operation added; `getOwnerDashboard`'s `alerts` and `exceptionsToday` now always answered (LOUD only for a client that showed them as waiting). **Phase split** (A-423, ADR-0026 Amendments, new opener section "B12 continued 11").

**For the parent session to schedule:**
- **B12 continued 11** (already inserted in the openers, before B09r): CR-060 (the egg reports) and the public API. CR-060 is not declined.
- **CR-067** (new on the frontend's `main` since B12 continued 9, the owner's low-priority request of 2026-12-01: `Payment.pendingApproval` and `ReconciliationBreak.pendingApproval`): PAY, larger than small and additive (a new composite field on two existing answers, read across the approval and the break), so it needs its own PAY phase or a slot in one; not built here, not declined.

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B12 continued 10 (`b12c10-rpt-reports-api`, from `main` `a3a72a0`), the only agent building.
2. **Scope:** the opener's, split at a boundary this context would reach: (b) the dashboard's move, the VAT return and the four exports; the egg reports (CR-060) and (c) the public API to B12 continued 11.
3. **Gate:** as the opener states it; for what was built: the owner dashboard answers within its budget from the reporting connection with `alerts` and `exceptionsToday` no longer pending, and runReport answers the VAT return (tied to the ledger's tax accounts to the pesewa) and the four statement and exception exports in their contract columns as PDF and XLSX. **Passed** (below).

## Baseline (before any change)

`pnpm test:coverage` on `main` at `a3a72a0` (2026-12-01), nothing changed in the worktree while it ran: **394 files, 4,879 tests passed, none failed or skipped.** Statements 94.42 %, branches 84.36 %, functions 98 %, lines 97.4 %.

## Contract changes

**2.57.0, minor** (entry in `docs/CONTRACT_CHANGELOG.md`):
- `runReport` answers `VAT_RETURN` (on screen, PDF, XLSX; new named example) and four exports, PDF and XLSX only (`PROFIT_AND_LOSS`, `BALANCE_SHEET`, `TRIAL_BALANCE`, `DAILY_EXCEPTIONS`; their columns in the description; named 202 examples). `SCREEN` for an export is 400 at `/format`.
- `listReportDefinitions`: `formats` is each definition's own.
- `getOwnerDashboard`: `alerts` and `exceptionsToday` always answered, `pendingFigures` `[]`; read on the reporting connection; kept up to 30 s per question.
- 617 operations from code, 52 planned; Redocly clean, no warnings.

## Built

| Item | What |
| --- | --- |
| Migration **0396** (FIN) | Views `fin.pub_account`, `fin.pub_accounting_period`, `fin.pub_period_balance`, `fin.pub_journal_line` (each line with its entry's period and kind and the levy a tax line names; no other party, no memo), granted to `hk_report`. |
| Migration **0397** (BIL) | View `bil.pub_document_line_tax` (each levy row of an issued sales document's line; no customer). |
| Migration **0398** (MDM) | View `mdm.pub_tax_levy` (every levy, its order, active or removed). |
| Migration **0399** (RPT) | `rpt.report_definition.formats` (`ck_report_definition_formats`), and the five definitions. |
| FIN (additive) | `index.ts` exports `profitAndLoss`, `balanceSheet`, `trialBalance` and `StatementAccount` (pure). |
| RPT domain | `finance.ts` (`vatReturn`, `statementTable`, `trialBalanceTable`, `dailyExceptionsTable`), the five codes' columns, three parameter shapes (`RANGE`, `BALANCE_AS_OF`, `DAY`), the schedules' parameters and covers for them, `dashboardAlerts`; `PENDING_FIGURES` empty; 100 percent. |
| RPT application and infrastructure | `Dashboards` on `REPORT_UNIT_OF_WORK` with `DashboardCache`; `Reports` reads the new codes (`statementAccounts`, `taxLevies`, `taxLedger`, `taxedLines` on `PgReportSource`), refuses a format a definition does not answer, carries the reader's investor branches; `ReportExports` decides them again when it makes the file; `ExceptionReports.dailyFiguresIn` and `dailyViewIn` (the report composed in two steps, its answer unchanged). |
| Platform | `DASHBOARD_CACHE_SECONDS` (default 30; the test app 0). |
| Docs | ADR-0109 and its index row; A-420 to A-423; ADR-0026 Amendments; the openers (B12 continued 11, its reference row, this section's split note); `rpt.md`, `fin.md`, `bil.md`, `mdm.md`; the RPT card; `docs/API.md`; OPERATIONS (the setting). |

## Decided

ADR-0109. The rest are A-420 to A-422.

## The gate, proved by running it

- `test/integration/rpt/dashboard-reporting.integration.spec.ts` (6 tests, the seeded farm with its trading day): every figure in one request, `pendingFigures` empty, within 3 s cold; `exceptionsToday` equals the day's report's item count for the same reader and `alerts` its unreviewed urgent and review items (an `INFO` one never); an investor item counted only while the reader holds `cap.capital.read`; the Manager 403. **The reporting role losing `inv.pub_stock_value` (the application's role keeping it) makes the dashboard fail**, so it reads on `hk_report`; restored, it answers. A kept answer is given to another Owner of the same branches with the same `asOf` and count after a new item, a branch named or another branch's Owner gets their own, and after 30 s it is read again; a reader whose role lost the dashboard is refused a kept answer. **Seen red by mutation:** the dashboard read on the application's connection and kept nothing failed 2 of 6.
- `test/integration/rpt/statement-exports.integration.spec.ts` (10 tests): the four ledger reports listed to the Owner and the Accountant, the exception export to the Manager too, each with its formats; the Manager refused the ledger's figures and every other role each of the five; on screen the exports are 400 at `/format` and nothing is recorded; their parameters read as their operations' (a backwards range 422, a year's P&L accepted). **The VAT return per levy equals the journal lines against the levy on 2100 and 1400 to the pesewa, its totals the trial balance's movement on 2100 (no manual journal touched either), its bases the issued documents' levy rows.** **The P&L and balance sheet files equal `getProfitAndLoss` and `getBalanceSheet` row for row; the trial balance file equals `getTrialBalance` row for row with its totals and `balanced`.** The exception file carries the Owner's items with an investor item and the Manager's without, each equal to their own report, then the count lines and totals. Each as PDF and XLSX by the worker. The Accountant's daily trial balance, exception report and VAT return schedules each make one export of the day before, as the Accountant. **Seen red by mutation:** the tax ledger without reversals, output read from debits and an off-by-one in the statement read failed 3 of 10.
- Unit: `src/modules/rpt/domain/finance.spec.ts` (the VAT return's signs, a line's base once, rate, a removed levy and a stray line, the largest amount; the statement rows; the trial balance; the exception file), `reports.spec.ts` (the three new parameter shapes), `schedules.spec.ts`, `dashboard.spec.ts` (alerts; nothing pending). **Seen red** before the code.
- Contract: `test/contract/b12c10/vat-return-exports.contract.spec.ts`.
- Changed: `report-runs` (the definition list and its pages; an unknown code for the 404), `dashboard` and `dashboard-sales` (nothing pending), the rollback walk (0396 to 0399).

## Security review (hakorem-security-review)

Boundaries crossed: TB2 back office (reports, dashboard), TB8 the database (new views and grants). SECURE_CODING_STANDARDS.md run item by item:
- **SC-01 input:** strict parameter reading per shape (unknown names 400 at `/parameters/<name>`, `/format` checked against the definition); no new body schema.
- **SC-02 authorisation:** every read authorised in the handler: `rpt.report.read` and the definition's own permission at the branch (`fin.report.read` for the ledger's figures, so the Manager cannot read them as a file either; `rpt.exceptions.read`), `rpt.report.export` for a file, bulk as before; whole-branch grants only; the exception file's investor items only for a reader of the investor books, decided at the request and again when the worker makes it; the dashboard authorises before any kept answer is given (tested). Wrong roles refused (tested). **The cache** is keyed by the question (branches, exception scope, date, period), never shared across different scopes (tested).
- **SC-03, SC-04:** parameterised SQL only, no dynamic SQL.
- **SC-05 money:** integer pesewas, kernel `Money`; no amount negative in a cell, signs as columns; the largest amount tested.
- **SC-06:** `runReport` keeps its idempotency key; nothing else writes.
- **SC-07, SC-08 logging:** no new log line carries a figure, token or personal data; the exception file carries names already in the reader's report.
- **SC-09 to SC-13:** not touched (no cookie, CORS, rate-limit group, upload or webhook changed).
- **SC-14:** no external call. **SC-15:** no empty catch. **SC-16:** errors are the existing envelope.
- **SC-17:** no approval. **SC-18:** no restricted field: the views publish no person, customer or supplier, and only a levy as a subledger party.
- **SC-19 to SC-21:** no outbound URL, no dependency added, no secret.
- **SC-22, SC-23:** nothing financial written; the ledger only read, on the reporting connection.
- **SC-24:** every run and export audited as before (`REPORT_RUN`, `EXPORT` with its row count).
- **Exports (abuse cases 9 and 76):** a statement or exception file is an ordinary export: permission, bulk above 100 rows with step-up (A-406, unchanged), recorded and audited with its row count, reaching the exception report as `BULK_EXPORT`; never beyond the reader's branches or the screen's own permission. **No new abuse path**, so no new threat model row; rows 77 to 82 stay free for the public API.
- **Not applicable, with reason:** identity, sessions and cookies (none touched; no cookie widened), uploads, webhooks and payments (none touched).

## Contract requests (the frontend's `main` at `531d99d`)

- **CR-061:** **implemented** in 2.57.0 as the `runReport` code `VAT_RETURN` (the backend prefers the report code to a `getVatReturn` operation: it runs, exports and schedules like every other report; zero-rated and exempt sales are in its totals).
- **CR-062 point 1:** **implemented** in 2.57.0 (four codes, PDF and XLSX only, the operations' own figures). Point 2 was answered in 2.49.0.
- **CR-060:** moves with B12 continued 11 (A-423); not declined.
- **CR-067 (new):** for the parent session to schedule (PAY, above); not declined.
- Every other request is answered as the last reports left them. Nothing declined.

## Seed

Not extended: nothing this phase built needs seeded data to run (the views and the reports read what the seeded farm already holds; the trading day's documents and postings carry VAT, NHIL and GETFund). A seeded schedule of a VAT return would cover one day (a relative date covers one day, A-419) and mislead; none added. No password, token or key seeded; no place outside the seeded farm named.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **397 files, 4,909 tests passed, none failed or skipped**, on `40198f3` (2026-12-01) after the last code and spec change: statements 94.44 %, branches 84.42 %, functions 98 %, lines 97.41 % (the baseline was 94.42, 84.36, 98, 97.4). Every full-coverage gate held, `src/modules/rpt/domain` at 100 %. **The first whole run, on `1febb05`, was red on the coverage gate only** (4,909 tests passed; `src/modules/rpt/domain` at 99.87 % statements: `isPending`'s callback was unreachable once the pending list was empty, and the trial balance's sort had a tie branch no account code reaches); fixed in `40198f3` without lowering any number, and the whole suite run again. Only this report followed. |
| Contract (`pnpm test:contract`) | 62 files, 151 tests passed; `contract:generate` unchanged after the last change |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly, `contract:generate` | Clean |
| End to end | Not run on this machine (the API image cannot be built here: the sandbox cannot reach the Alpine package mirror, as in B12 continued 7 to 9). CI's fresh-clone job runs `test:e2e` and `test:smoke`; its run is named in the closing message. |

## Deferred

- **B12 continued 11** (A-423): CR-060 (the egg reports) and the public API (keys and webhooks).
- **CR-067** (PAY): for the parent session to schedule.
- BL-135, BL-136 as before; a past day's stock report (A-411, A-418).
- B09r; B13 (BL-134 stands; NFR-001's k6 run covers the dashboard).

## Questions for the owner

- A-406 (still open): is a report export bulk above 100 rows (as built) or above 1,000?
- A-413 (still open): mortality per 1,000 head-days, or a percentage of the head?
- A-421: should the VAT return be readable by the Manager (it is the ledger's tax figures, so only `fin.report.read` holders now)?
- A-420: are 30 seconds an acceptable age for the owner dashboard's figures?

## Notes for the frontend track

- **2.57.0:** the VAT return runs on screen with `runReport` (`VAT_RETURN`); show `netDuePesewas` with `netDueDirection`, never a sign of your own. The P&L, balance sheet, trial balance and exception report screens can offer XLSX and PDF through `runReport` with the screen's own parameters (`from`/`to`, `asOf`, `date`, `branchId`); never `SCREEN` for those four (400). `listReportDefinitions.formats` now differs per report. The dashboard's `alerts` and `exceptionsToday` are live and `pendingFigures` is empty; `asOf` may be up to 30 seconds old.

## CI

A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request merges only when each one is green.

## Next session

B12 continued 11 (`b12c11-rpt-eggs-api`, from `main`), exactly as `docs/prompts/session-openers.md` carries it:

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c10-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104,
ADR-0106, ADR-0107, ADR-0108, ADR-0109 and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9, 73 and
76, and the rows 77 to 82 this phase may add). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 11 only, on branch b12c11-rpt-eggs-api, in this order (the reports' framework was built
in B12 continued 7, ADR-0106, the operational reports in B12 continued 8, ADR-0107, the reporting facts and schedules
in B12 continued 9, ADR-0108, and the ledger's reports and the dashboard's move in B12 continued 10, ADR-0109: a new
code is a definition row by migration, a ReportSource read over published views on the reporting connection, a pure
tabulation in RPT's domain in its contract example's columns, and its tests; never change the fifteen codes' answers,
the facts, the schedules or the dashboard; CAP, CST, the daily exception report, its seed and its rules setting as
before):
1. RPT: the egg report codes (CR-060, the owner, 2026-11-23, from the frontend's F12): EGG_SALES_BY_SHOP,
   EGG_CRATE_MARGIN, EGG_BREAKAGE and EGG_STOCK_VALUATION, each listed with its parameters and a named example, on
   screen and as PDF and XLSX; quantities in eggs (the base unit `EGG`) with the crate's figure beside them, money in
   integer pesewas, stock at cost never at price. Every margin is over the selling price, (price less cost) over
   price, and anything over cost is markup and named markup (the owner, 2026-11-23), the margin per crate included,
   with breakage spread over the good crates. Each may be scheduled as the others are (ADR-0108). Never seed a
   password, token or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited; a key never in a log line) and webhooks
   (signed, replay-safe, retried through the outbox).
Stop at the gate and write docs/sessions/B12c11-rpt-eggs-api.md.
```
