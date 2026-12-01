# B12 continued 8: the operational reports (split after the six codes)

Date: 2026-12-01 · Branch `b12c8-rpt-reports-api`, from `main` at `cd07094` (#153, B12 continued 7) · Status: **phase split (A-416): the six operational reports built to their gate; the rest moves to B12 continued 9.** The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both B13's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-411 | **Stock on hand and ageing stock read stock as it stands.** `to` is optional and must be today (a past day 422 `REPORT_PERIOD_INVALID` `BEFORE_TODAY`): inventory publishes its position and pools as they stand. Each line is valued as `getStockOnHand` values it (INV's `valueBalanceLines`), so the total equals that read's `totalValueAtCostPesewas`. Rows: location and product for plain stock, a lot by its number, a pen's animals by product with their tags (`Goat (G-0142 to G-0145)`). | Owner |
| A-412 | **Ageing stock and expiring lots.** Ageing: each lot of goods on hand (no species), aged from its production day, else its first movement; flocks left out. Expiring: each lot on hand at each location expiring inside a window that may run into the future (at most 92 days), days left below zero once past. | Owner |
| A-413 | **Mortality is deaths per 1,000 head-days (FR-RPT-002).** The planned example's "Mortality %" matched no definition; the column is now `ratePerThousandHeadDays` (three places) and the example corrected. Per physical location holding live stock: head-days are the head at the start of each day summed, from inventory's movements; deaths are `MORTALITY` movements out of it on days in the period, counted on the day inventory wrote them off; the loss is their value. | Owner |
| A-414 | **Feed conversion is LIV's own figure.** One row per flock and per pen's animals of one species there the whole period; feed, gain and ratio by LIV's `feedShare` and `groupGrowth` over the same members as `listGrowth` (a pen's animals without the flocks, which have their own rows); three places. | Owner |
| A-415 | **Deliveries on time.** In the period by the slot's day, else the dispatch day; cancelled not counted; an open one only once past due; on time when delivered by the end of the slot, else of the dispatch day; by the driver last assigned ("Not assigned" otherwise). | Owner |
| A-416 | **The split.** Built and merged here: the six operational reports. Moved unchanged to **B12 continued 9** (`b12c9-rpt-reports-api`, before B09r): the reporting facts and FR-RPT-010, report schedules and the seeded schedule, CR-060, CR-061, CR-062 point 1, the dashboard's move and the public API. BL-108, named for this phase, was already done in B12 continued 3. | Parent session |

**ADR conflicts: none. No stop.** **ADR-0107** (new, Proposed): the operational reports read their modules' published views on the reporting connection (as ADR-0106 decided) and apply those modules' own pure rules, exported through their `index.ts`, so no figure is computed twice. **Contract 2.55.0, minor**: no field, parameter or status of an implemented operation removed, renamed or retyped; the planned `MORTALITY_RATE` example's rate column renamed (LOUD for a client built on that example). **Phase split** (A-416, ADR-0026 Amendments, new opener section "B12 continued 9").

**For the parent session to schedule: B12 continued 9** (already inserted in the openers, before B09r). No contract request is left unanswered or larger than this phase could carry other than CR-060 to CR-062 point 1, which move with it.

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B12 continued 8 (`b12c8-rpt-reports-api`, from `main` `cd07094`), the only agent building.
2. **Scope:** the opener's order: the six remaining codes with their facts and FR-RPT-010, schedules, the egg reports, the VAT return, the four exports, the dashboard's move, then the public API; split at the first boundary the context would not reach after a merged green gate.
3. **Gate:** as the opener states it; for the part built here: runReport answers the six operational codes in their contract examples' columns, each tied to its module of record, on screen and as PDF and XLSX. **Passed for that part** (below); the rest is B12 continued 9's gate.

## Baseline (before any change)

`pnpm test:coverage` on `main` at `cd07094` (2026-12-01), nothing changed while it ran: **388 files, 4,818 tests passed, none failed or skipped.** Statements 94.35 %, branches 84.21 %, functions 97.97 %, lines 97.37 %.

## Contract changes

**2.55.0, minor** (entry in `docs/CONTRACT_CHANGELOG.md`):
- `runReport` answers `STOCK_ON_HAND`, `AGEING_STOCK`, `EXPIRING_LOTS`, `MORTALITY_RATE`, `FEED_CONVERSION` and `DELIVERY_PERFORMANCE` (`OPERATIONAL`: the Owner and the Manager), on screen and as PDF and XLSX; `listReportDefinitions` lists them (example extended).
- Parameters: the two stock reports take an optional `to` (today only) and `branchId`; `EXPIRING_LOTS` a window of expiry dates that may run into the future; the other three a period.
- `REPORT_PERIOD_INVALID` gains the detail code `BEFORE_TODAY`.
- Planned examples corrected: `MORTALITY_RATE` per 1,000 head-days (`ratePerThousandHeadDays`, the totals carry head-days and the rate); `FEED_CONVERSION`'s ratio to three places; the "(B12 continued 8)" notes removed.
- 614 operations from code, 55 planned; Redocly clean, no warnings.

## Built

| Item | What |
| --- | --- |
| Migration **0386** (INV) | `inv.pub_stock_unit`, granted to `hk_report`. |
| Migration **0387** (DEL) | `del.pub_delivery` (no customer, address or contact), granted to `hk_report`. |
| Migration **0388** (LIV) | `liv.pub_batch`, `liv.pub_animal`, `liv.pub_weighing`, `liv.pub_feed_allocation` (no cost, owner or supplier), granted to `hk_report`. |
| Migration **0389** (RPT) | The six definitions, `OPERATIONAL`, `rpt.report.operational`. |
| INV, additive | `valueBalanceLines` and `balanceLineKey` (pure, beside `valueLines`), exported; 100 percent. |
| LIV, additive | `groupGrowth`, `feedShare`, `headOf` exported through `index.ts`. |
| RPT domain | `operational.ts` (the six tabulations, `dueDeliveries`, `percentText`, `identifiersLabel`), `report-parameters.ts` (as-of and window shapes); 100 percent. |
| RPT application and infrastructure | `Reports.read`/`tabulate` for the six; `feed-groups.ts` (LIV's growth over the published rows); `PgReportSource.stock`, `penMortality`, `deliveries`, `feed` (published views only). |
| Contract | `runReport` and `listReportDefinitions` examples and descriptions; 2.55.0. |
| Docs | ADR-0107 and its index row; A-411 to A-416; `data-model/rpt.md`; the RPT card (RPT imports INV and LIV, pure rules only); `docs/API.md` (RPT, the error catalogue); ADR-0026 Amendments; the openers (B12 continued 8 marked split, B12 continued 9 inserted, its reference row). |

## Decided

ADR-0107. The rest are A-411 to A-416's readings.

## The gate, proved by running it

- `test/integration/rpt/operational-reports.integration.spec.ts` (7 tests, the seeded farm with its trading day): the six listed to the Owner and the Manager and not to the Accountant; every one refused to the Accountant, the Storekeeper, the Cashier, Sales, the Driver and the Farm hand; `STOCK_ON_HAND`'s total equal to `getStockOnHand`'s `totalValueAtCostPesewas` for the branch, its rows summing to it; each `AGEING_STOCK` lot's value equal to inventory's own lines of that unit, its received day and age from the unit's production day or first movement; `EXPIRING_LOTS` equal to the lots on hand in the window by SQL, with days left; the as-of and window rules (`BEFORE_TODAY`, `IN_THE_FUTURE`, `FROM_AFTER_TO`, `PERIOD_TOO_LONG`, `from` refused on a stock report); **each of the six exported as XLSX and as PDF by the worker**, `READY` with the screen's row count, the sheet's header the first column's label and its body the screen's rows.
- `test/integration/liv/growth-breeding.integration.spec.ts` (two new tests): `FEED_CONVERSION` states the flock and the pen's goats exactly as `listGrowth` does (100.000 kg on 40.000 kg, 2.500; 33.000 kg on 13.200 kg, 2.500); `MORTALITY_RATE` states the broiler house by hand: 20 head at the start of each of three days, 2 deaths written off today, 60 head-days, 33.333 per 1,000, loss 9,500; total deaths equal LIV's posted deaths.
- `test/integration/del/routes.integration.spec.ts` (one new test): `DELIVERY_PERFORMANCE` by driver equals DEL's ended deliveries of the day by SQL, the late (failed) one counted.
- `test/integration/rpt/report-runs.integration.spec.ts`: the definition list and its paging with the ten codes; a code not answered (`VAT_RETURN`) 404. The four codes' answers unchanged.
- `src/modules/rpt/domain/operational.spec.ts` (exact figures: 3 over 1,500 is 2.000, 18 of 20 is 90.00, 16 of 18 is 88.89, a lot over two locations, days left below zero); `src/modules/inv/domain/valuation/pool-lines.spec.ts` (a pool split over its lines by location order, a unit's pool over branches, nothing without a pool).
- Contract shapes: `test/contract/b12c8/operational-reports.contract.spec.ts` (each code in its example's keys).
- Rollback walk names 0386 to 0389. No new permission or grant; no new operation, so the handler and identifier walks are unchanged.

## Security review (hakorem-security-review)

Boundaries crossed: TB2 back office (the reports), TB8 the database (six new views, granted to `hk_report`). SECURE_CODING_STANDARDS.md run item by item.
- **Authorisation:** the six are `OPERATIONAL`: `rpt.report.read` and `rpt.report.operational` (the Owner and the Manager), checked in the application; the Accountant and every other role refused (tested); branch scope as before (whole-branch grants, or the one `branchId`, 403 elsewhere).
- **Data beyond scope (abuse case 76):** each read is filtered to the run's branches; a pool shared with another branch is read whole to value the lines exactly, but only the run's branches' lines are shown. The new views carry no personal data: no customer, address, phone, supplier, cost of a person or owner; drivers appear by display name only, to the Owner and the Manager.
- **Exports (abuse case 9):** unchanged path: permission, the bulk rule above 100 rows with step-up, audit with row count, five-minute link.
- **Input:** strict parameters per report shape (unknown refused by name, calendar dates, UUID branch); every query parameterised; no dynamic SQL; dates from the application clock (ADR-0067: no `now()` in the new SQL).
- **Database:** views only, select granted to `hk_app`, `hk_worker`, `hk_report`; `hk_report` still cannot read a module table (the B12 continued 7 test holds).
- **No new abuse path**, so no new threat model row; cases 77 to 82 stay free for B12 continued 9 (the public API).
- **Not applicable, with reason:** uploads, webhooks, payments, sessions and cookies (none touched; no cookie widened).

## Contract requests (the frontend's `main` at `b04d2a6`)

- **CR-060, CR-061, CR-062 point 1:** move with B12 continued 9 (A-416); not declined.
- **CR-018:** the remaining operational codes the contract named are now answered (2.55.0).
- Every other request is answered as the last reports left them (CR-062 point 2 in B12 continued 4, CR-063 in 2.35.0, CR-064 in 2.52.0, CR-065 in B12g, CR-066 in 2.54.0). Nothing declined.

## Seed

Not extended: the six reports read the seeded farm as it is (the stock, the flocks and the trading day). The seeded report schedule moves with schedules to B12 continued 9. No password, token or key seeded.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **390 files, 4,842 tests passed, none failed or skipped**, on `5ce7fe7` (2026-12-01) after the last code and spec change: statements 94.39 %, branches 84.27 %, functions 97.99 %, lines 97.39 % (the baseline was 94.35, 84.21, 97.97, 97.37). Every full-coverage gate held, `src/modules/rpt/domain` and `src/modules/inv/domain/valuation` at 100 %. Only this report followed. The branch's push run on `5ce7fe7` (46575338013) passed. |
| Contract (`test/contract/b12c7`, `test/contract/b12c8`) | 2 files, 2 tests passed; `contract:generate` unchanged after the last change |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly, `contract:generate` | Clean |
| End to end | Not run on this machine (the API image cannot be built here: the sandbox cannot reach the Alpine package mirror, as in B12 continued 7). CI's fresh-clone job runs `test:e2e` and `test:smoke`; its run is named in the closing message. |

## Deferred

- **B12 continued 9** (A-416): the reporting facts (`stock_position_fact`, daily sales totals and the others in `rpt.md`) and FR-RPT-010; a past day's stock report (A-411); report schedules (FR-RPT-006) and the seeded schedule; CR-060, CR-061, CR-062 point 1; the dashboard's move; the public API (keys and webhooks).
- B09r; B13 (BL-134 stands).

## Questions for the owner

- A-406 (still open): is a report export bulk above 100 rows (as built) or above 1,000?
- A-413: mortality per 1,000 head-days, as the SRS defines it, or a percentage of the head (as `listGrowth` shows)?

## Notes for the frontend track

- **2.55.0:** six more codes are listed to the Owner and the Manager (not the Accountant) and run like the others. `STOCK_ON_HAND` and `AGEING_STOCK` take no dates (or `to` = today); `EXPIRING_LOTS` takes a window that may end in the future. **`MORTALITY_RATE`'s rate column is `ratePerThousandHeadDays`** (a decimal string to three places), not the planned `ratePercent`; render columns from `result.columns`. `FEED_CONVERSION`'s ratio has three places.

## CI

A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request merges only when each one is green.

## Next session

B12 continued 9 (`b12c9-rpt-reports-api`, from `main`), exactly as `docs/prompts/session-openers.md` carries it:

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c8-rpt-reports-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104,
ADR-0106, ADR-0107 and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9, 73 and 76, and the rows 77 to
82 this phase may add). Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 9 only, on branch b12c9-rpt-reports-api, in this order (the reports' framework was built
in B12 continued 7, ADR-0106, and the six operational reports in B12 continued 8, ADR-0107: a new code is a definition
row by migration, a ReportSource read over published views on the reporting connection, a pure tabulation in RPT's
domain in its contract example's columns, and its tests; never change the ten codes' answers; CAP, CST, the daily
exception report, its seed and its rules setting as before):
1. RPT: the reporting facts (docs/data-model/rpt.md: at least the stock position and the daily sales totals) and
   FR-RPT-010's nightly comparison of their key totals with the modules of record (rpt.ProjectionDriftDetected, both
   figures, nothing corrected; a past day's stock report may then read the daily stock position, A-411). Report
   schedules (rpt.report_schedule, listReportSchedules, createReportSchedule, updateReportSchedule, FR-RPT-006: once
   per occurrence, through the export path and NTF, recipients who hold the report's permissions when it runs).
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
Stop at the gate and write docs/sessions/B12c9-rpt-reports-api.md.
```
