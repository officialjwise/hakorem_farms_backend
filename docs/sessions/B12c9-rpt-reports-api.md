# B12 continued 9: the reporting facts and scheduled reports (split after split point (a))

Date: 2026-12-01 · Branch `b12c9-rpt-reports-api`, from `main` at `e79de62` (#154, B12 continued 8) · Status: **phase split (A-298): the reporting facts with FR-RPT-010 and report schedules built to their gate; the rest moves to B12 continued 10.** The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both B13's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-417 | **The daily sales totals are a fact per completed sale** (`rpt.sale_fact`), refreshed from ORD's published completed sales by the events that change them (counter, collection, delivery, the settlement events that complete a delivered or collected order, a void): the order and the business day an event names are replaced from the view; a rebuild replaces every row. The nightly comparison covers the 92 days ending yesterday by day, branch and channel (count and gross), publishes `rpt.ProjectionDriftDetected` with both figures and corrects nothing. The per-line facts of `rpt.md` stay unbuilt until a report reads them. | Owner |
| A-418 | **The daily stock position is taken once per business date, minutes after it ends**, valued as the stock report values it, with the last movement the database had recorded (`inv.pub_movement.recorded_at`, new). Compared nightly with the movement ledger up to that mark, in quantity only: inventory keeps no valuation history (BL-136). A past close is never taken again. A past day's stock report still waits (A-411 stands). | Owner |
| A-419 | **Report schedules:** a five-field cron in Africa/Accra (daily, weekly on a day, monthly on a day 1 to 28); `parameters.relativeDate` `TODAY` or `YESTERDAY`; each occurrence once, the latest due only, counted from when the schedule was made, given a new cron or resumed; one export per recipient permitted then, made as that recipient; a recipient who left is skipped; bulk reports not schedulable; the Owner and the Accountant manage, the Manager reads. | Owner |
| A-297 | **A scheduled report reaches its recipient in the console, not by email yet**: NTF resolves no staff email; the message links the run, and `getReportRun` gives the file (BL-135). | Owner |
| A-298 | **The split.** Built and merged here: the facts with FR-RPT-010, and schedules with the seeded schedule. Moved unchanged to **B12 continued 10** (`b12c10-rpt-reports-api`, before B09r): CR-060 (egg reports), CR-061 (the VAT return), CR-062 point 1 (the four exports), the dashboard's move, and the public API. | Parent session |

**ADR conflicts: none. No stop.** **ADR-0108** (new, Proposed): the reporting facts are refreshed from published views on the events that name what changed (as CST's are, ADR-0102) and rebuilt the same way; FR-RPT-010 compares the sales by day and the stock close in quantity; each scheduled occurrence runs once as one export per recipient, made as that recipient. **Contract 2.56.0, minor**: no field, parameter or status of an implemented operation removed, renamed or retyped; three planned operations moved into code; new 422 `REPORT_SCHEDULE_INVALID`. **Phase split** (A-298, ADR-0026 Amendments, new opener section "B12 continued 10").

**For the parent session to schedule: B12 continued 10** (already inserted in the openers, before B09r). It carries CR-060, CR-061 and CR-062 point 1 (larger than this phase could carry after the facts and schedules); they are not declined. **BL-108** (named in the brief) was already built in B12 continued 3 (`PROVIDER_PAID_AFTER_FAILURE` for mobile money, on the exception report), as B12 continued 8 recorded; nothing more was needed.

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B12 continued 9 (`b12c9-rpt-reports-api`, from `main` `e79de62`), the only agent building.
2. **Scope:** the opener's order, split at the first boundary the context would not carry to a merged gate: (a) the facts with FR-RPT-010 and schedules; (b) the egg reports, the VAT return, the exports and the dashboard's move; (c) the public API.
3. **Gate:** as the opener states it; for split point (a): the facts are projected and rebuildable, FR-RPT-010's nightly comparison reports a projected total changed by 1 pesewa as `rpt.ProjectionDriftDetected` and corrects nothing, and a schedule delivers once per occurrence. **Passed** (below); the rest is B12 continued 10's gate.

## Baseline (before any change)

`pnpm test:coverage` on `main` at `e79de62` (2026-12-01), nothing changed while it ran: **390 files, 4,842 tests passed, none failed or skipped.** Statements 94.39 %, branches 84.27 %, functions 97.99 %, lines 97.39 %.

## Contract changes

**2.56.0, minor** (entry in `docs/CONTRACT_CHANGELOG.md`):
- `listReportSchedules` (`rpt.schedule.read`), `createReportSchedule` and `updateReportSchedule` (`rpt.schedule.manage`) move into code with their planned shapes.
- `parameters` takes `relativeDate` (`TODAY`, `YESTERDAY`) only; the cron is daily, weekly or monthly only; a bulk report cannot be scheduled; new 422 `REPORT_SCHEDULE_INVALID` (`REPORT_UNKNOWN`, `BULK_REPORT`, `CRON_UNSUPPORTED`, `RECIPIENT_COUNT`, `RECIPIENT_REPEATED`, `RECIPIENT_UNKNOWN`, `RECIPIENT_NOT_PERMITTED`).
- Examples corrected to real report codes; seeded roles gain the two permissions.
- 617 operations from code, 52 planned; Redocly clean, no warnings.

## Built

| Item | What |
| --- | --- |
| Migration **0390** (INV) | `inv.pub_movement` gains `recorded_at` at its end (additive). |
| Migration **0391** (RPT) | `rpt.sale_fact`, `rpt.stock_close`, `rpt.stock_position_fact` (PROJECTION), written only by `rpt.refresh_sale_facts` and `rpt.put_stock_close`. |
| Migrations **0392**, **0393** (IAM) | `rpt.schedule.read`, `rpt.schedule.manage`; granted to the Owner and the Accountant (both), the Manager (read). |
| Migration **0394** (RPT) | `rpt.report_schedule` (MASTER), `rpt.report_schedule_occurrence` (LEDGER, once per occurrence by key), the export request's `schedule_id`, the run's schedule fk. |
| Migration **0395** (NTF) | Template `SCHEDULED_REPORT_READY` (IN_APP) and its trigger on `rpt.ScheduledReportReady`. |
| RPT domain | `facts.ts` (drift by key, the window, age and expiry), `schedules.ts` (the cron, the latest occurrence, the relative date, what a file covers); `parameterShape`; 100 percent. |
| RPT application and infrastructure | `ReportingFacts` (consumer `rpt.reporting-facts`, `rebuild`, `closeStock`, `compare`, `nightly`), `ReportSchedules` (list, create, update, `runDue`), `PgFactStore`, `PgScheduleStore`; `Reports.exportScopeIn` and `recipientScopeIn`; `ReportExports` publishes `rpt.ScheduledReportReady`; `rpt.ProjectionDriftDetected` classified as `PROJECTION_DRIFT` (abuse case 15). |
| NTF | `StaffNotifications` tells a scheduled report's recipient in the console, linking the run (`scheduledReportOf`, 100 percent). |
| Worker | `report-schedules` (every minute), `reporting-facts` (00:20 Africa/Accra). |
| Seed | `farm-rpt.ts`: the Accountant's weekly sales summary schedule (Monday 06:30, yesterday, PDF, to the Accountant and the Owner); no password, token or key. |
| Docs | ADR-0108 and its index row; A-417 to A-419, A-297, A-298; BL-135, BL-136; `rpt.md`, `inv.md`; the RPT card; `docs/API.md` (RPT, the error catalogue); OPERATIONS (two jobs); DOMAIN_MODEL (two events); the runbook `stock-balance-drift.md` (Reporting facts); ADR-0026 Amendments; the openers. |

## Decided

ADR-0108. The rest are A-417 to A-419 and A-297.

## The gate, proved by running it

- `test/integration/rpt/projection-drift.integration.spec.ts` (8 tests, the seeded farm with its trading day): the sales facts equal ORD's own totals by day, branch and channel after the outbox settles, and the projector's checkpoint is written; a deleted fact is made again by `rebuild()` to the same rows; the application, the worker and the reporting role cannot write a fact, the reporting role reads them and cannot call the refresh; the day's stock position is taken once (a second take writes nothing), its value at the branch equals `STOCK_ON_HAND`'s total for the Manager, and its mark equals the last movement recorded, to the microsecond; **the next night finds nothing to report; a sale's gross raised by 1 pesewa is reported as `rpt.ProjectionDriftDetected` with both figures (projected and ORD's) and the row is left as altered**; it reaches the daily exception report as `PROJECTION_DRIFT` with amount 1; a stock line raised by one unit is reported in quantity against the ledger and left.
- `test/integration/rpt/report-schedule.integration.spec.ts` (9 tests): the Manager and every other role refused to schedule, every role but the three refused to list or change; the Accountant refused a schedule of an operational report (403); every broken rule at once (bulk, cron, a recipient not permitted, one unknown), an unknown report, a repeated recipient, a stock report for yesterday (422 `REPORT_PERIOD_INVALID`), an unknown parameter (400), nothing written; created with a key and replayed; nothing sent before it was made; **delivered once the next morning with the scheduler firing twice at once: one occurrence, one export per recipient made as that recipient's own run of the day before, each told in the console, `lastRunAt` set**; a recipient whose grant was withdrawn is skipped and named; paused sends nothing, a stale version 409, resumed counts from the resumption; another branch's or no schedule 404.
- `test/integration/rpt/seeded-reporting.integration.spec.ts`: the seeded schedule (the Accountant's, to the Accountant and the Owner, nothing sent) and the seeded grants; a second seed run writes nothing.
- Unit: `src/modules/rpt/domain/facts.spec.ts`, `schedules.spec.ts` (the cron's accepted and refused forms; 14 November at 07:00 delivered once whenever the scheduler fires that day; weekly and monthly; nothing before the schedule counts), `exceptions.spec.ts` (the new classifier), `src/modules/ntf/domain/messages.spec.ts`.
- Contract shapes: `test/contract/b12c9/report-schedules.contract.spec.ts`; the drift and slice contract tests updated.
- Walks: the rollback walk names 0390 to 0395; the handler walk names the three operations; the identifier walk lists `listReportSchedules` as taking none and walks `createReportSchedule`; the NTF trigger and template lists name the new message.

## Security review (hakorem-security-review)

Boundaries crossed: TB2 back office (the schedules), TB8 the database (new tables, functions and grants). SECURE_CODING_STANDARDS.md run item by item.
- **Authorisation:** every operation checked in the handler (`rpt.schedule.read`, `rpt.schedule.manage`, branch-scoped where a branch is named); wrong roles refused (tested); a schedule at another branch answers 404 to a change. The maker must be able to run and export the report there. **Each recipient receives only what they could run themselves:** the export is made as the recipient, over the branches the recipient reads, and the permissions are checked when the occurrence runs and again when the worker makes the file (abuse case 76: no data beyond scope). New permissions granted by a separate migration.
- **Exports (abuse case 9):** a scheduled export is an ordinary export run: recorded with its row count and audited `EXPORT`; a bulk report is never scheduled (a schedule cannot step up), and an export grown past 100 rows fails `BULK_NOT_CLEARED`. No file link travels in a message: the console links the run, and the file is a five-minute signed link from `getReportRun`, logged.
- **Input:** strict schemas (unknown fields refused), the cron and relative date read strictly in the domain; parameterised queries only; no dynamic SQL; dates from the application clock (no `now()` in the new SQL; the stock close's mark is the database's own recorded time, compared only with itself).
- **Integrity (abuse case 15):** the facts are written only by `SECURITY DEFINER` functions; the nightly comparison reports a difference with both figures and corrects nothing; it reaches the exception report as `PROJECTION_DRIFT` (case 15, which already names drift alerts).
- **Logging:** the drift log line carries figures and dates only; the message carries the report's name, dates and format; no personal data, token or secret.
- **Database:** classes declared (PROJECTION, MASTER, LEDGER with `platform.reject_change`), grants by class; `hk_report` reads the facts and cannot write them (tested).
- **No new abuse path**, so no new threat model row; rows 77 to 82 stay free for B12 continued 10 (the public API).
- **Not applicable, with reason:** identity, sessions and cookies (none touched; no cookie widened), uploads, webhooks and payments (none touched).

## Contract requests (the frontend's `main` at `b04d2a6`)

- **CR-060, CR-061, CR-062 point 1:** move with B12 continued 10 (A-298); not declined.
- Every other request is answered as the last reports left them. Nothing declined; no new request since B12 continued 8.

## Seed

Extended: one report schedule (`farm-rpt.ts`, `SEED_REPORT_SCHEDULE`), made through `createReportSchedule` by the seeded Accountant; it sends nothing until the first Monday after the seed. No password, token or key seeded; no place outside the seeded farm named.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **394 files, 4,879 tests passed, none failed or skipped**, on `fc9ca0c` (2026-12-01) after the last code and spec change: statements 94.43 %, branches 84.37 %, functions 98.00 %, lines 97.40 % (the baseline was 94.39, 84.27, 97.99, 97.39). Every full-coverage gate held, `src/modules/rpt/domain` and `src/modules/ntf/domain` at 100 %. Only this report followed. |
| Contract (`pnpm test:contract`) | 61 files, 149 tests passed; `contract:generate` unchanged after the last change |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly, `contract:generate` | Clean |
| End to end | Not run on this machine (the API image cannot be built here: the sandbox cannot reach the Alpine package mirror, as in B12 continued 7 and 8). CI's fresh-clone job runs `test:e2e` and `test:smoke`; its run is named in the closing message. |

## Deferred

- **B12 continued 10** (A-298): CR-060, CR-061, CR-062 point 1, the dashboard's move and caching (NFR-023), and the public API (keys and webhooks).
- BL-135 (scheduled reports by email to staff), BL-136 (the stock close compared and rebuilt in value).
- A past day's stock report reading the close (A-411, A-418): the close exists; no report reads it yet.
- The health endpoint does not yet show the drift job's outcome beyond the job log (`platform.job_run`); FR-RPT-010's "visible in health" joins the health endpoint when its reconciliation contributors are built (none exists yet for any nightly comparison, CST's included).
- B09r; B13 (BL-134 stands).

## Questions for the owner

- A-406 (still open): is a report export bulk above 100 rows (as built) or above 1,000?
- A-413 (still open): mortality per 1,000 head-days, as the SRS defines it, or a percentage of the head?
- A-297: is a console notification acceptable for scheduled reports until staff email exists (BL-135)?

## Notes for the frontend track

- **2.56.0:** the schedule screens can go live: list (`rpt.schedule.read`), create and change (`rpt.schedule.manage`, the Owner and the Accountant). Send `parameters: { relativeDate: 'TODAY' | 'YESTERDAY' }` only; offer daily, weekly on a day (0 Sunday to 6 Saturday) and monthly on a day 1 to 28; show `REPORT_SCHEDULE_INVALID`'s `details` per field. A scheduled file appears in each recipient's own `listReportRuns`, and an in-app notification links `/reports/runs/{id}`.

## CI

A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request merges only when each one is green.

## Next session

B12 continued 10 (`b12c10-rpt-reports-api`, from `main`), exactly as `docs/prompts/session-openers.md` carries it:

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c9-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104,
ADR-0106, ADR-0107, ADR-0108 and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9, 73 and 76, and the
rows 77 to 82 this phase may add). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 10 only, on branch b12c10-rpt-reports-api, in this order (the reports' framework was built
in B12 continued 7, ADR-0106, the six operational reports in B12 continued 8, ADR-0107, and the reporting facts and
schedules in B12 continued 9, ADR-0108: a new code is a definition row by migration, a ReportSource read over published
views on the reporting connection, a pure tabulation in RPT's domain in its contract example's columns, and its tests;
never change the ten codes' answers, the facts or the schedules; CAP, CST, the daily exception report, its seed and its
rules setting as before):
1. RPT: the owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
   NFR-023 performance budget, move its reads onto the hk_report connection (REPORT_UNIT_OF_WORK, ADR-0106), and remove
   `alerts` and `exceptionsToday` from RPT's PENDING_FIGURES (the daily exception report answers them now).
   The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-060 to CR-062. Every margin is over the selling
   price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23),
   CR-060's margin per crate included. Add the egg report codes (CR-060), the VAT return (CR-061, tied to the ledger's
   tax accounts to the pesewa), and the statement and exception report exports (CR-062: PROFIT_AND_LOSS, BALANCE_SHEET,
   TRIAL_BALANCE and DAILY_EXCEPTIONS, their figures the operations' own; DAILY_EXCEPTIONS carries the report's count
   lines as well as its items). Each new code may be scheduled as the others are (ADR-0108). Never seed a password,
   token or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited; a key never in a log line) and webhooks
   (signed, replay-safe, retried through the outbox).
Stop at the gate and write docs/sessions/B12c10-rpt-reports-api.md.
```
