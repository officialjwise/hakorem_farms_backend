# B12 continued 7: reports, exports, the dashboard and the public API (split after the reports' framework)

Date: 2026-12-01 · Branch `b12c7-rpt-reports-api`, from `main` at `7229fb4` (#152, B12g) · Status: **phase split (A-410): the reports' framework and its first four codes built to their gate; the rest moves to B12 continued 8.** The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both B13's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-405 | **Which reports a role runs, and which exports are bulk.** Each definition names its permission: `FINANCIAL` (`SALES_SUMMARY`, `SALES_BY_CASHIER`, `PURCHASES`) needs `rpt.report.read` (Owner, Manager, Accountant); `OPERATIONAL` also the new `rpt.report.operational` (Owner and Manager, migration 0380), so the Accountant runs the financial reports only; the customer list also `mdm.customer.read`. A report covers the whole branches where the caller holds them, or the one `branchId` names (403 otherwise). Every export of the customer list, and any other of more than 100 rows, is bulk: `rpt.report.export.bulk` (the Owner) with a fresh step-up, decided when asked. | Owner |
| A-406 | **The bulk threshold is 100 rows, not 1,000.** SA-02 and FR-RPT-005 say 100; 0374's text and a later SA-02 line say 1,000; the lower one asks for step-up more often. | Owner |
| A-407 | **No report row is stored anywhere.** The rows go to the caller in the 201 only; a replay answers the recorded run with `result: null`; the run list and the run answer `result: null`; a file's five-minute link comes from `getReportRun` only. | Owner |
| A-408 | **What the four reports count.** `SALES_SUMMARY`: completed orders by Accra day and channel, each order's gross split over its cleared payments (`pay.pub_order_payment`) by `allocate` when they cover it (change never inflates sales), else each method at what it paid and the rest "On account"; the total is the dashboard's sales. `SALES_BY_CASHIER`: completed counter sales by salesperson, voids from the exception report's `SALE_VOID` items. `PURCHASES`: posted purchase receipts at cost by day received (reference: the delivery note, else the receipt number), approved or paid supplier invoices and credit notes at net by invoice date; totals received, invoiced, credited (`creditedPesewas` new). `CUSTOMER_LIST`: live, not anonymised. | Owner, Accountant |
| A-409 | **Where a report runs.** ADR-0023 (generation in the worker) read with the contract (screen 201 at once, export 202): a screen run is read in the API but only on the new reporting connection (`DATABASE_URL_REPORT`, pool 2 of the role's 5, 30-second timeout); every file is made by the worker's `report-exports`. A timeout is 201 `FAILED` `TIMED_OUT`; an export whose asker lost the permission is `NO_LONGER_PERMITTED`, one that grew past 100 rows without bulk clearance `BULK_NOT_CLEARED`. | Owner |
| A-410 | **The split.** Built and merged here: the framework and four codes. Moved unchanged to **B12 continued 8** (`b12c8-rpt-reports-api`, before B09r): the six other codes with their facts and FR-RPT-010, schedules, CR-060 to CR-062 point 1, the dashboard's move, the seeded schedule and the public API. | Parent session |

**ADR conflicts: none. No stop.** **ADR-0106** (new, Proposed): reports run on the reporting connection, exports in the worker, no report row stored; it reads ADR-0023 together with the contract's `runReport` rather than against it (A-409). **Contract 2.54.0, minor**: no field, parameter or status of an implemented operation removed, renamed or retyped. **Phase split** (A-410, ADR-0026 Amendments, new opener section "B12 continued 8").

**For the parent session to schedule: B12 continued 8** (already inserted in the openers, before B09r). No contract request is left unanswered or larger than this phase could carry other than CR-060 to CR-062 point 1, which move with it.

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B12 continued 7 (`b12c7-rpt-reports-api`, from `main` `7229fb4`), the only agent building.
2. **Scope:** the opener's order, reports first: definitions and runs, runReport for every listed code with its exports, the egg reports, the VAT return, the four exports, the dashboard's move; then the public API; split at the first boundary the context would not reach after a merged green gate.
3. **Gate:** as the opener states it; for the part built here: runReport answers every code `listReportDefinitions` lists, in its contract example's columns, on screen and as PDF and XLSX; a bulk export needs step-up and reaches the exception report. **Passed for that part** (below); the rest is B12 continued 8's gate.

## Baseline (before any change)

`pnpm test:coverage` on `main` at `7229fb4` (2026-12-01): **386 files, 4,777 tests passed, none failed or skipped.** Statements 94.31 %, branches 84.16 %, functions 97.97 %, lines 97.35 %.

## Contract changes

**2.54.0, minor** (entry in `docs/CONTRACT_CHANGELOG.md`):
- `listReportDefinitions`, `runReport`, `listReportRuns`, `getReportRun` move into code with their planned shapes. The API answers `SALES_SUMMARY`, `SALES_BY_CASHIER`, `PURCHASES` and `CUSTOMER_LIST`; the six other examples stay (summaries marked "B12 continued 8") and those codes are 404 and not listed until then.
- `runReport`'s `x-permission` now reads `rpt.report.read` (it was a sentence); the export, bulk and per-report permissions are in its description, with the behaviours (201 screen, 201 FAILED on a timeout, 202 QUEUED then READY with a five-minute link, bulk step-up when asked, a replay without its rows, strict parameters).
- `listReportDefinitions`' example: the four codes, each period report's `from` and `to` required.
- `listReportRuns` and `getReportRun`: own runs only (the planned "everyone's with rpt.report.audit" withdrawn: no such permission exists); `createdBy` naming another person answers an empty page.
- `PURCHASES` totals gain `creditedPesewas`.
- Seeded roles: the Owner and the Manager gain `rpt.report.operational`.
- `placeOrder`'s description (CR-066): what a replayed key answers to another browser. No behaviour changed.
- 614 operations from code, 55 planned; Redocly clean, no warnings.

## Built

| Item | What |
| --- | --- |
| Migration **0380** (IAM) | `rpt.report.operational`, granted to the Owner and the Manager. |
| Migration **0381** (RPT) | `rpt.report_definition` (LOOKUP, the four codes), `rpt.report_run` (LEDGER, insert-only, `ck_report_run_file`, `ck_report_run_failure`), `rpt.report_export_request` (WORK). |
| Migrations **0382 to 0385** (additive views) | `pay.pub_order_payment`, `pur.pub_supplier_invoice`, `inv.pub_goods_receipt_ref`, `mdm.pub_customer_list`; each granted to `hk_report`. |
| Platform | `DATABASE_URL_REPORT` (required by the API and the worker), `DB_REPORT_POOL_MAX`, `DB_REPORT_STATEMENT_TIMEOUT_MS`; `REPORT_POOL`, `REPORT_UNIT_OF_WORK`; compose and `.env.example` pass `HK_REPORT_PASSWORD`. |
| RPT domain | `reports.ts` (codes, columns, the bulk rule, the four tabulations), `report-parameters.ts`, `report-files.ts` (sheet and PDF lines); 100 percent. |
| RPT application | `Reports` (definitions, runs, the run list and the run), `ReportExports` (the worker's job), `ReportStore` and `ReportSource` ports. |
| RPT infrastructure and interface | `PgReportStore`, `PgReportSource` (published views and `rpt` only); `ReportsController`; four contract fragments. |
| Worker | `report-exports` every 15 seconds (`docs/OPERATIONS.md` section 8). |
| Seed | `farm-rpt.ts`' `rpt-report-runs`: the seeded Accountant's sales summary of the week on screen. |
| CR-066 | `placeOrder`'s description, and a test that holds it. |
| Docs | ADR-0106 and its index row; A-405 to A-410; `data-model/rpt.md`; the RPT card; `docs/API.md` (RPT, the error catalogue); OPERATIONS (configuration, the job); threat model case 76; ADR-0026 Amendments; the openers (B12 continued 8 inserted, its reference row). |

## Decided

ADR-0106. The rest are A-405 to A-410's readings.

## The gate, proved by running it

`test/integration/rpt/report-runs.integration.spec.ts` (18 tests, on the seeded farm with its trading day) and `src/modules/rpt/domain/reports.spec.ts` (20):
- **Definitions:** the Owner and the Manager are listed the four codes, the Accountant the three financial ones; paging with a signed cursor; every other role 403 on the list, a run and the run list.
- **Each code in its example's columns, tied to its module of record:** `SALES_SUMMARY` totals equal the completed orders' count and gross from `ord.sales_order`, the rows sum to it, and the dashboard's sales series answers the same figure; `SALES_BY_CASHIER` rows equal completed counter sales by salesperson; `PURCHASES` received equals the seed's purchase receipts at cost (written out from the seed), invoiced equals approved supplier invoices; `CUSTOMER_LIST` rows equal the live customers, refused to the Accountant.
- **Runs recorded and audited, no row kept:** the run row with its parameters and row count, the `REPORT_RUN` audit row; an update of a run refused by the database.
- **Parameters:** 400 at `/parameters/shop`, 422 `REPORT_PERIOD_INVALID`, 404 for `STOCK_ON_HAND` (not yet answered), 400 for a format the contract does not name; another branch's `branchId` 403, and without one an owner elsewhere reads only their own branch.
- **Replay:** the same key answers the recorded run without its rows; a changed body 409; one run row.
- **Exports:** an XLSX queued (202), made by `ReportExports`, `READY` with a link expiring exactly 300 seconds on; the file EXPORT, CONFIDENTIAL, `rpt`'s, the asker's; its sheet has the header, the screen's rows and the totals' gross as cedis; one `EXPORT` audit row with the row count and `bulk: false`; the request removed. A PDF the same (`%PDF-`, the report's name).
- **Bulk:** the Manager is refused the customer list's export (403); the Owner with a stale step-up is refused `STEP_UP_REQUIRED` and nothing is queued; after a fresh step-up the export is made, audited with the live customer count and `bulk: true`, and the exception sweep raises one `BULK_EXPORT` item (`BULK`, REVIEW, abuse case 9, subject `REPORT_RUN`).
- **A lost permission:** an export whose asker lost `rpt.report.export` before the worker made it is `FAILED` `NO_LONGER_PERMITTED`.
- **Ownership:** each person lists only their own runs, newest first; anyone else's run, or a random id, is 404.
- **The reporting connection:** as `hk_report`, `ord.sales_order` and `mdm.customer` are refused, the new views and `rpt`'s report tables read, the export queue refused; a run whose read is blocked past the 500 ms timeout (an exclusive lock held on `ord.sales_order`) is 201 `FAILED`, recorded `TIMED_OUT`.
- **Contract shapes:** `test/contract/b12c7/reports.contract.spec.ts`.
- **Walks:** the handler walk and the identifier walk cover the four operations (every wrong role 403; a random code or run 404); the rollback walk names 0380 to 0385; the seeded grants hold `rpt.report.operational` for the Owner and the Manager.

## Security review (hakorem-security-review)

Boundaries crossed: TB2 back office (the reports), TB8 the database (a new login role connection, four views, three tables). SECURE_CODING_STANDARDS.md run item by item.
- **Authorisation:** every operation declares `rpt.report.read`; the handler checks the report's own permission, the customer read for the customer list, the export permission, and the bulk permission with step-up, each in the application; branch scope from whole-branch grants; own runs only (404 otherwise); wrong roles tested on every operation.
- **Exports (abuse case 9):** a permission; bulk step-up decided by rows counted when asked, nothing queued on refusal; every export audited with user, parameters and row count and raised as `BULK_EXPORT`; the file confidential, linked five minutes, each issue logged; the worker re-checks the asker's permissions and refuses an export that grew past the bulk line.
- **Data beyond scope (new abuse case 76):** a report reads only the asker's whole branches, the worker only the branches read when asked; `hk_report` cannot read a module table (tested); no report row stored (A-407), so customer phones never outlive the answer or the file.
- **Input:** strict parameters per report (unknown refused by name), dates checked as calendar dates, `branchId` a UUID; every query parameterised; no dynamic SQL.
- **Logging:** an export failure logs the run id, code and the error, never a row; the audit keeps parameters and counts only.
- **Database:** `rpt.report_run` LEDGER with `platform.reject_change`; grants follow the classes; `hk_report` gets select on the views and the two report tables only.
- **Rate limit:** the console group on all four.
- **Not applicable, with reason:** uploads (none; the export file is written by the worker, never uploaded), webhooks and payments (none touched; `pay.pub_order_payment` is a read-only view), sessions and cookies (unchanged; no cookie widened, the investor portal's move is B13's).

## Contract requests (the frontend's `main` at `20eef59`)

- **CR-066:** **implemented** in 2.54.0 (description; the behaviour already held, now tested).
- **CR-018** (SALES_SUMMARY and PURCHASES): **implemented**, with SALES_BY_CASHIER and CUSTOMER_LIST.
- **CR-060, CR-061, CR-062 point 1:** move with B12 continued 8 (A-410); not declined. **CR-062 point 2** (the grants) was built in B12 continued 4.
- Every other request is answered as the last reports left them. Nothing declined.

## Seed

Extended: `farm-rpt.ts` gains `rpt-report-runs`, the seeded Accountant's sales summary of the week on screen (tested in `seeded-reporting`); no password, token or key. The seeded report schedule moves with schedules to B12 continued 8.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **388 files, 4,818 tests passed, none failed or skipped**, on `98201c7` (2026-12-01) after the last code and spec change: statements 94.35 %, branches 84.21 %, functions 97.97 %, lines 97.37 % (the baseline was 94.31, 84.16, 97.97, 97.35). Every full-coverage gate held, `src/modules/rpt/domain` at 100 %. Only this report followed. |
| Contract (`pnpm test:contract`) | 59 files, 147 tests passed, on `98201c7`; `contract:generate` unchanged |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly, `contract:generate` | Clean |
| End to end (`pnpm test:e2e` after `scripts/setup.sh`, under the compose lock) | Not completed on this machine: `scripts/setup.sh` bootstrapped the roles, applied every migration to 0385 and ran the whole seed (the new report run included, through the CLI with `DATABASE_URL_REPORT` from the generated `.env`), then building the API image failed because this sandbox cannot reach the Alpine package mirror (`apk upgrade`: DNS). CI's fresh-clone job runs the same steps with the image built, then `test:e2e` and `test:smoke`; its run is named in the closing message. |

## Deferred

- **B12 continued 8** (A-410): `STOCK_ON_HAND`, `AGEING_STOCK`, `EXPIRING_LOTS` (INV must publish its value per line additively), `MORTALITY_RATE`, `FEED_CONVERSION`, `DELIVERY_PERFORMANCE`, the reporting facts and FR-RPT-010; report schedules (FR-RPT-006); CR-060, CR-061, CR-062 point 1; the dashboard's move; the seeded schedule; the public API (keys and webhooks).
- B09r; B13 (BL-134 stands).

## Questions for the owner

- A-406: is a report export bulk above 100 rows (as built, the cautious reading) or above 1,000?

## Notes for the frontend track

- **2.54.0:** `runReport` answers `SALES_SUMMARY`, `SALES_BY_CASHIER`, `PURCHASES` and `CUSTOMER_LIST`; `listReportDefinitions` lists only these (the Accountant three). An export answers 202 `QUEUED`: poll `getReportRun` until `READY` (within the minute), then open `file.url` within five minutes; ask `getReportRun` again for a fresh link. The customer list's export, and any report over 100 rows, needs a fresh step-up (403 `STEP_UP_REQUIRED`). A replay answers `result: null`: run again to show rows. `PURCHASES` totals gain `creditedPesewas`.
- **CR-066:** the behaviour you rely on is now stated and tested.

## CI

A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request merges only when each one is green.

## Next session

B12 continued 8 (`b12c8-rpt-reports-api`, from `main`), exactly as `docs/prompts/session-openers.md` carries it:

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c7-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104,
ADR-0106 and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9, 73 and 76, and the rows 77 to 79 this
phase may add). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 8 only, on branch b12c8-rpt-reports-api, in this order (the reports' framework was built
in B12 continued 7, ADR-0106: a new code is a definition row by migration, a ReportSource read over published views on
the reporting connection, a pure tabulation in RPT's domain in its contract example's columns, and its tests; never
change the four codes' answers; CAP, CST, the daily exception report, its seed and its rules setting as before):
1. RPT: the six remaining codes (STOCK_ON_HAND, AGEING_STOCK and EXPIRING_LOTS, valued as INV values each line, which
   INV publishes additively; MORTALITY_RATE, FEED_CONVERSION and DELIVERY_PERFORMANCE), with the reporting facts they
   read (docs/data-model/rpt.md) and FR-RPT-010's nightly comparison of their key totals (rpt.ProjectionDriftDetected);
   the operational ones need rpt.report.operational (A-405). Report schedules (rpt.report_schedule,
   listReportSchedules, createReportSchedule, updateReportSchedule, FR-RPT-006: once per occurrence, through the export
   path and NTF, recipients who hold the report's permissions when it runs).
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection (REPORT_UNIT_OF_WORK, ADR-0106), and remove
`alerts` and `exceptionsToday` from RPT's PENDING_FIGURES (the daily exception report answers them now).
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-060 to CR-062. Every margin is over the selling
price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23),
CR-060's margin per crate included. Add the egg report codes (CR-060), the VAT return (CR-061, tied to the ledger's tax
accounts to the pesewa), and the statement and exception report exports (CR-062: PROFIT_AND_LOSS, BALANCE_SHEET,
TRIAL_BALANCE and DAILY_EXCEPTIONS, their figures the operations' own; DAILY_EXCEPTIONS carries the report's count
lines as well as its items). Extend farm-rpt.ts with a seeded report schedule. Never seed a password, token or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited; a key never in a log line) and webhooks
   (signed, replay-safe, retried through the outbox).
Stop at the gate and write docs/sessions/B12c8-rpt-reports-api.md.
```
