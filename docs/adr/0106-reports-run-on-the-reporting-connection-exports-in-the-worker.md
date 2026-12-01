# ADR-0106: Reports run on the reporting connection, exports are made by the worker, and no report row is stored

- **Status:** Proposed (the owner reviews A-405 to A-409)
- **Date:** 2026-12-01
- **Session:** B12 continued 7
- **Deciders:** backend track; the owner reviews A-405 to A-409

## Context

ADR-0023 asks for reports read under `hk_report` (published views and `rpt` only, a statement timeout, a lower
connection limit), report generation in the worker with large reports as files, every run recorded with its row count,
export as a permission and bulk exports behind step-up. The contract (B1) answers `runReport` on screen at once (201)
and an export later (202 `QUEUED`, then `getReportRun`). `hk_report` existed since B2 with its grants, but no process
connected as it: the owner dashboard reads on the application's connection (A-149). FR-RPT-005 and threat model abuse
case 9 ask for a bulk export's step-up decided by its row count, and for no data beyond the caller's scope. A report can
carry personal data (the customer list's names and phones).

## Options considered

1. **Every run, screen included, queued for the worker.** Closest to ADR-0023's letter, but the contract's 201 with
   the rows would be a 202 for every run: a breaking change of a planned shape, and a screen that polls for a table.
2. **Screen runs in the API on the application's connection, exports in the worker.** Simple, but a report could then
   read any table `hk_app` can, and nothing but code review keeps it to the published views.
3. **Screen runs in the API on a separate pool connected as `hk_report`, exports in the worker on the same role;
   the rows counted when an export is asked for; no row stored.**

## Decision

Option 3.

- **The reporting connection.** `DATABASE_URL_REPORT` is required by the API and the worker; `PlatformModule` gives
  `REPORT_POOL` (at most `DB_REPORT_POOL_MAX`, default 2, of the role's 5) and `REPORT_UNIT_OF_WORK`, with
  `DB_REPORT_STATEMENT_TIMEOUT_MS` (default 30 s) on every session. RPT's `ReportSource` reads only published views
  (`ord.pub_completed_sale`, `ord.pub_sale_order`, and new: `pay.pub_order_payment`, `pur.pub_supplier_invoice`,
  `inv.pub_goods_receipt_ref`, `mdm.pub_customer_list`) and RPT's own projections; the database refuses anything else.
  Authorisation, names and the run's record are on the application's connection, through IAM and MDM's interfaces.
- **Definitions** are `rpt.report_definition` (LOOKUP, migration 0381), each naming the permission that runs it; a
  `FINANCIAL` report needs `rpt.report.read`, an `OPERATIONAL` one `rpt.report.operational` too (migration 0380, the
  Owner and the Manager), so the Accountant runs the financial reports (A-405). A code is listed only when `runReport`
  answers it.
- **A screen run** is read in the request on the reporting connection, recorded in `rpt.report_run` (LEDGER: code,
  parameters, format, status, row count, duration, data time, who) and audited `REPORT_RUN`; a statement the timeout
  cancels is recorded `FAILED` `TIMED_OUT`.
- **An export** is counted when asked for: a bulk export (a definition marked bulk, or more than 100 rows, A-406) needs
  `rpt.report.export.bulk` with a fresh step-up before anything is written. The request waits in
  `rpt.report_export_request` (WORK); the worker's `report-exports` job reads it again over the branches the asker read
  when they asked, makes the PDF (the platform's PDF writer) or workbook (the platform's XLSX writer, formulas
  neutralised), writes it to the private store (purpose `EXPORT`, confidential), records the run with its file, removes
  the request and audits `EXPORT` with the row count and `bulk`, in one transaction; the exception report's sweep reads
  that audit row as `BULK_EXPORT` (ADR-0103). The asker must still hold the permissions when it is made.
- **No report row is stored** (A-407): not in the run, not in the idempotency row (a replay answers the run without
  its rows), not in the audit. A file is linked for five minutes by `getReportRun` only, each issue logged.

## Consequences

- A heavy report cannot read a module's table or hold more than two connections per process, and a slow one is
  cancelled; the counter's tables see only readers' locks.
- `runReport` keeps its planned shapes; `listReportRuns` and `getReportRun` answer the caller's own runs only.
- Every later report is a definition row, a `ReportSource` read over published views, a pure tabulation in RPT's domain
  and its columns as in its contract example; schedules (FR-RPT-006) reuse the export path.
- Moving reporting to a replica later is pointing `DATABASE_URL_REPORT` at it (ADR-0023).
- Binds: `docs/data-model/rpt.md`, `docs/API.md` (RPT), `docs/OPERATIONS.md` (configuration, `report-exports`).

## Verification

`src/modules/rpt/domain/reports.spec.ts` (parameters, the bulk rule, each report's rows and totals, the files);
`test/integration/rpt/report-runs.integration.spec.ts` (each report tied to its module of record on the seeded trading
day, the Accountant's list, every wrong role, the branch scope, replays, exports in the worker, the bulk step-up and its
exception item, a lost permission, the reporting role's reach, a statement cancelled by the timeout);
`test/contract/b12c7/reports.contract.spec.ts`; `src/platform/config/app-config.spec.ts`.
