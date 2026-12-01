# B12 continued 15: the accounting export

Date: 2026-12-01 · Branch `b12c15-accounting-export`, from `main` at `db293b1` (#161, B12 continued 14) · Pull request #162 · Status: **gate passed.** The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both B13's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-442 | **Which periods, and what the file says.** Only a LOCKED or CLOSED period exports (422 `ACCOUNTING_EXPORT_INVALID`, `PERIOD_NOT_LOCKED`); "idempotent by range and version" read as by period, scope (every branch or one), format and the period's `version`, which moves on every lock, close and reopen. `entriesCount` is the file's rows, one per journal line. `CSV_GENERIC_JOURNAL` carries entry number, date, kind, event, line, account code and name, branch code, debit, credit and currency; never a party, memo or the entry's description. | Owner, Accountant |
| A-443 | **Who exports.** `api.accounting_export.read` and `.create` (step-up) for the Owner and the Accountant only; whole-branch at the branch named, or at every branch the period's lines name; a reader lists only exports whose every branch they hold; the file is fetched by its maker or a holder of `platform.file.read.any`. | Owner |
| A-444 | **How it is watched.** Every answer that hands an export out (a repeat included, not an idempotent replay) is audited `EXPORT`, always `bulk: true`: a REVIEW `BULK_EXPORT` item with abuse cases 9 and 83. A file that would not tie is refused and logged as an error, not an exception item (the nightly ledger check reports the drift behind it). | Owner |

A-299 and A-445 to A-449 are unused and stay with lane B's block; so are ADR-0115, BL-141 to BL-149 and threat model rows 84 and 85.

**ADR conflicts: none. No stop.** **ADR-0114** (new, Proposed). **Contract 2.62.0, minor** (below). **No split.** One reading of the opener is recorded in ADR-0114: "reading FIN only through its published views" is done by FIN's own `JournalExportSource` over two new FIN views, which API imports through FIN's `index.ts`; API never names a FIN object, so the schema-name rule that only CST and RPT select from `pub_` views (`publishedViewReaders`, MODULE_BOUNDARIES section 7) is unchanged.

**For the parent session to schedule:** nothing new. No new frontend contract request (the frontend's `main` is still at `531d99d`).

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B12 continued 15 (`b12c15-accounting-export`, from `main` `db293b1`), the only agent building.
2. **Scope:** the accounting export (FR-API-012): the export port and its neutral CSV adapter, FIN read only through its published views, the file stored and hashed, idempotent by period and version, audited with its row count, a step-up permission.
3. **Gate:** both operations serve; the file's debit and credit totals are equal and equal the trial balance for the period to the pesewa, proved against a hand total; running it twice returns the same export; audited with its row count, step-up, on the daily exception report as an export; wrong role and stale step-up refused; abuse case 83 with its two tests. **Passed** (below).

## Baseline (before any change)

`pnpm test:coverage` on `main` at `db293b1` (2026-12-01), nothing changed in the worktree while it ran: **408 files, 5,020 tests passed, none failed or skipped.** Statements 94.51 %, branches 84.56 %, functions 97.99 %, lines 97.44 %.

## Contract changes

**2.62.0, minor** (entry in `docs/CONTRACT_CHANGELOG.md`). No field, parameter or status of an implemented operation removed, renamed or retyped.
- `listAccountingExports` (`api.accounting_export.read`) and `createAccountingExport` (`api.accounting_export.create`, `x-requires-step-up: true` as planned) served with their planned shapes; descriptions and `x-error-codes` filled in. `AccountingExport`, `AccountingExportCreate`, `AccountingExportPage` unchanged.
- New permissions `api.accounting_export.read`, `api.accounting_export.create` (Owner, Accountant; the seeded role matrix lists them).
- New 422 `ACCOUNTING_EXPORT_INVALID` (`PERIOD_UNKNOWN`, `PERIOD_NOT_LOCKED`, `PERIOD_CHANGED`, `UNBALANCED`, `DEBITS_DIFFER_FROM_TRIAL_BALANCE`, `CREDITS_DIFFER_FROM_TRIAL_BALANCE`).
- 636 operations from code, 33 planned; Redocly clean, no warnings.

## Built

| Item | What |
| --- | --- |
| Migrations | 0411 FIN's views `fin.pub_period_ref` and `fin.pub_journal_export_line` (`hk_app` only; no party, memo or description); 0412 the two permissions (`create` step-up); 0413 grants to the Owner and the Accountant; 0414 `api.accounting_export` (LEDGER: `branch_ids`, `period_version`, the totals, the file and its 32-byte hash; `uq_accounting_export_version` NULLS NOT DISTINCT; a farm-wide row balances; nil totals exactly when empty; `reject_change`). All four in the rollback walk. |
| FIN (additive) | `JournalExportSource` (`periodIn`, `linesIn` from the two views; `trialBalanceTotalsIn` exactly as `getTrialBalance` computes it), exported through `index.ts`; `PgJournalExportStore`. No existing function changed. |
| API domain (100 % gate) | `accounting-export.ts`: which periods export, totals summed from lines, the tie to the trial balance, the cedis cell, the file name. |
| API application | `AccountingExports` (`list`, `create`): authorise first; read the period, its lines and the trial balance at read committed; refuse anything that does not tie; write the object outside any transaction; register the file, insert the row and audit in a serializable transaction that checks the period's version again. The port `AccountingExportAdapter`. |
| API infrastructure | `CsvGenericJournal` (the one adapter, through the platform's CSV writer, formula injection neutralised); `PgAccountingExportStore`. |
| RPT | The sweep's `EXPORT` finding names an accounting export (`ACCOUNTING_EXPORT`) and adds abuse case 83. |
| Docs | ADR-0114 and its index row; A-442 to A-444; threat model row 83 and R23; BL-140; `docs/data-model/api.md` and `fin.md`; the API and FIN cards; `docs/API.md` (Integrations, the file's layout, the error code); the 2.62.0 changelog. |

## Decided

ADR-0114. The rest are A-442 to A-444.

## The gate, proved by running it

`test/integration/api/accounting-export.integration.spec.ts` (11 tests), on the seeded farm:
- **`exports balanced journals idempotently` (FR-API-012's test name):** three manual journals entered by hand in the latest ended period the seed left empty, GHS 12,500.00 + GHS 375.05 + GHS 9,999.99 = **2,287,504 pesewas** on each side (the hand total, a literal in the test); the period locked; the export answers 201 with 6 rows; the file's debit and credit columns, read back with the platform's CSV reader and summed by string to integer pesewas, are each exactly 2,287,504, and `getTrialBalance` for the period answers the same two figures; each row's date, account, branch and amounts as entered; no journal description or person's name in the file; `contentHash` is the SHA-256 of the stored bytes. Asked again by the Owner with a new key: the same body (id, file, hash); a replay of the first key: the same body; one row in `api.accounting_export`; two `EXPORT` audit rows.
- **One branch:** its own export (`journal-YYYY-MM-DDW.csv`) whose totals equal DDW's trial balance.
- **List:** newest first, paged; a reader holding only the test branch sees nothing.
- **Who (abuse case 83, control):** Manager, Storekeeper, Cashier, Sales, Farm hand and Driver 403 on both operations, nothing written; a step-up 301 seconds old 403 `STEP_UP_REQUIRED`; an Accountant of the test branch alone refused for DDW named and for the farm-wide export whose lines are all at DDW, both refusals audited `AUTHORISATION_FAILURE`, nothing written; an open period 422 `PERIOD_NOT_LOCKED`; an unknown one `PERIOD_UNKNOWN`; a format outside the enum 400.
- **Abuse case 83, detection:** after the sweep, three REVIEW `BULK_EXPORT` items (`sourceKind` `BULK`, abuse cases 9 and 83, the row count 6), and case 83 on the Owner's `GET /exceptions/daily-report`.
- **The seeded farm's own period:** the current period, locked, exported farm-wide: its rows, debits and credits equal the journal lines summed in SQL, debits equal credits, and both equal `getTrialBalance` for the period (read from the period balances, as a locked period is).
- **The table:** `hk_app` can neither update nor delete an export; a second row of the same period, scope, format and version is refused by `uq_accounting_export_version`; a farm-wide row whose sides differ by `ck_accounting_export_balanced`.
- **Seen red:** with the totals made to skip one line and the per-branch authorisation removed on purpose, 7 of the 11 failed (the hand total refused as not tying, the branch refusals let through); restored, all 11 passed. The first run failed 6 for the test's own reasons (a session's ten-minute access token outlived by the clock, a PENDING file read through the scanner's gate), fixed in the spec. The domain and adapter tests were written beside the code, not every one ahead of it.

Unit: `api/domain/accounting-export.spec.ts` (12), `api/infrastructure/csv-generic-journal.spec.ts` (3), one new case in `rpt/domain/exceptions.spec.ts`. Contract: `test/contract/b12c15/accounting-exports.contract.spec.ts` (`AccountingExport`, `AccountingExportPage`, the error envelope). The handler walk, the identifier walk, the step-up contract test, the rollback walk and the seeded-reporting setup-twice test cover the new operations and migrations.

## Security review (hakorem-security-review)

In the pull request body, item by item (SC-01 to SC-24). Boundaries: TB2 back office and the database. One finding fixed in the branch (SC-23: the period's lines are read at read committed, never in a serializable scan); R23 accepted (a downloaded export is outside the system). No key can hold either permission (ADR-0112).

## Contract requests (the frontend's `main` at `531d99d`)

No new request since the last report. Every request is answered as the last reports left them (CR-067 in 2.59.0). Nothing declined.

## Seed

Not extended with an export, on purpose: an export needs a LOCKED period, and the seeded farm locks none so that it keeps trading on every date a later phase or a person posts on; locking one in the seed would refuse those postings. The seeded role matrix gives the Owner and the Accountant both permissions (migration 0413), so an export of the seeded farm is one lock and one call away. No password, token or key seeded.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **411 files, 5,046 tests passed, none failed or skipped**, on `6f9e8cb` (the last code change, 2026-12-01): statements 94.52 %, branches 84.59 %, functions 98 %, lines 97.45 % (baseline 94.51, 84.56, 97.99, 97.44). Every full-coverage gate held, `api/domain` and `rpt/domain` included; no threshold touched. Only this report followed. |
| Contract (`pnpm test:contract`) | 67 files, 157 tests passed, on `9392e29`; `contract:generate` unchanged after the last change |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly | Clean |
| End to end | Not run on this machine (the API image cannot be built here, as in B12 continued 7 to 14). CI's setup job runs the stack twice from a clean checkout; its runs are named below. |

## CI

- `049179c` (the code and docs as first pushed): push run 46744849276, cancelled by the next push before its jobs finished (its coverage-merge job then failed for want of the cancelled shards); never re-run.
- `6f9e8cb` (the read-committed fix, the last code change): push run **46745155004, success**. No pull_request run: the pull request (#162) was opened after it.
- `main` did not move while the merge slot was held (still `db293b1`): no rebase, no renumbering.
- A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request merges only when each one is green.

## Deferred

- BL-140 (an export with subledger detail); BL-139, BL-137, BL-138, BL-135, BL-136 as before.
- B09r; B13 (BL-134 stands).

## Questions for the owner

- A-442: is exporting only a locked month right, or should the current month export too (it would differ each time it is asked)?
- A-443: should the Manager export the ledger as well (built: the Owner and the Accountant only)?
- A-406 (still open): is a report export bulk above 100 rows (as built) or above 1,000?
- A-413 (still open): mortality per 1,000 head-days, or a percentage of the head?
- A-437 to A-439: as in the last report.

## Notes for the frontend track

- **2.62.0:** the accounting export screen can be built against real answers. Offer only LOCKED or CLOSED periods (an open one is 422 `ACCOUNTING_EXPORT_INVALID`, `PERIOD_NOT_LOCKED`: tell the Accountant to lock the month first). Creating needs a fresh step-up. Asking again for the same period, scope and format answers the same export; show `entriesCount` as rows and `contentHash` for the accountant to compare. `PERIOD_CHANGED` means ask again. Download the file through `createFileSignedUrl` with `file.id` (its maker, or a holder of `platform.file.read.any`).

## Next session

B09r (`b09r-reconciliation-real-files`, from `main`), exactly as `docs/prompts/session-openers.md` carries it. It runs once the owner supplies its two real files (a bank statement export and a real Paystack settlement), and before B13.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report.
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, read ADR-0065 (its "Evidence required" section first), A-214, docs/data-model/pay.md, the PAY card in
docs/MODULE_BOUNDARIES.md, B09a continued 2's report on the Settlements API, and the two real files the owner provides
(read them where the owner puts them; never copy them into the repository). Load hakorem-ledger, hakorem-money,
hakorem-migration, hakorem-seed, hakorem-security-review and hakorem-tests.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B09r only: replace the settlement CSV import with a scheduled pull from Paystack's Settlements API
(idempotent by settlement id, the transactions matched by our reference), keeping the import endpoint only if the
owner asks; rewrite the bank statement parser against the bank's real export (header rows, date and amount formats,
debit and credit columns, references in the narration, charges, reversals); rewrite each matching rule against what
the files actually contain, test-first, each test naming its source file; invented fixtures only. Any rule the files
cannot settle goes to the owner as a question, never a guess.
Stop at the gate, write docs/sessions/B09r-reconciliation-real-files.md, and merge into main when every run on the pull
request is green.
```
