# ADR-0109: The VAT return and the statement exports read the published ledger with FIN's own rules; the exception export reuses the report's own composition

- **Status:** Proposed (the owner reviews A-420 to A-422)
- **Date:** 2026-12-01
- **Session:** B12 continued 10
- **Deciders:** backend track; the owner and the Accountant review A-420 to A-422

## Context

CR-061 asks for a VAT return on `runReport`, tied to the ledger's tax accounts to the pesewa; CR-062 point 1 asks for the
profit and loss, balance sheet, trial balance and daily exception report as PDF and XLSX, "their figures the
operations' own, so a file always matches the screen". ADR-0106 decided that every report is read on the reporting
connection (`hk_report`: published views and RPT's own tables only), and ADR-0107 that a report applies the owning
module's own pure rules to its published views rather than copying them. FIN's statements are computed by pure rules
(`profitAndLoss`, `balanceSheet`, `trialBalance`) over account figures that `PgStatementStore` reads from FIN's own
tables, a locked or closed period from its balances (ADR-0058). FIN published no view of its journal lines, accounts or
periods, so nothing on the reporting connection could read them. The daily exception report is RPT's own: its items
live in RPT's tables, but it is composed by `ExceptionReports` (scope, counts, rates, count lines, names). The owner
dashboard (A-149) read its figures on the application's connection.

## Options considered

1. **Call FIN's `FinancialStatements` and RPT's `ExceptionReports` as the asker, on the application's connection.**
   The figures are the operations' own by construction, but the reports would leave the reporting connection, against
   ADR-0106, and a heavy export would hold the application's pool.
2. **Project ledger facts into RPT and rebuild the statements there.** ADR-0023's long-term shape, but a second
   statement engine that would drift from FIN's screens.
3. **Publish the ledger as views, read them on the reporting connection exactly as FIN reads its tables, and apply
   FIN's own pure rules (ADR-0107's pattern); reuse the exception report's own composition, its reads on the reporting
   connection.**

## Decision

Option 3.

- **Views, additive, granted to `hk_report`:** FIN `fin.pub_account` (live accounts, with the subledger they break down
  by), `fin.pub_accounting_period`, `fin.pub_period_balance`, `fin.pub_journal_line` (each line with its entry's period
  and kind, and the levy a tax line names; no other subledger party is published) (migration 0396); BIL
  `bil.pub_document_line_tax` (each levy row of an issued sales document's line, no customer) (0397); MDM
  `mdm.pub_tax_levy` (0398). None names a person, a customer or a supplier.
- **Rules reused, not copied:** FIN exports `profitAndLoss`, `balanceSheet` and `trialBalance` (pure) through its
  `index.ts`; RPT's source reads the account figures with `PgStatementStore.accounts`' own query over the views, and
  the integration test proves each file equal to its operation's answer row for row.
- **The VAT return** (A-421) reads the lines against each levy on the accounts that break down by levy (output a
  liability, input an asset) from the postings' entries, and the taxable base from the issued documents' levy rows.
- **The exception export** (A-422) calls `ExceptionReports.dailyFiguresIn` on the reporting connection and
  `dailyViewIn` on the application's (names and documents), the same two steps `getDailyExceptionReport` now takes on
  one connection; an investor item is included only where the asker reads the investor books, decided again when the
  worker makes the file.
- **Definitions** (0399) name their formats: the four exports `PDF` and `XLSX` only.
- **The owner dashboard** (A-420) authorises on the application's connection and reads on the reporting connection,
  its answer kept briefly per question.

## Consequences

- A statement file states what its screen states, and the VAT return what the ledger holds, to the pesewa; a change to
  FIN's statement rules changes the files with them. A change to FIN's statement query must be made in RPT's source
  too: the equality tests fail until it is.
- The reporting connection now reads the whole journal (lines, not memos or parties other than levies): data class
  CONFIDENTIAL, as the reports themselves.
- No module imports RPT; RPT imports FIN's pure rules (FIN is a lower layer, already imported for the cash position).
- Binds: `docs/data-model/rpt.md`, `fin.md`, `bil.md`, `mdm.md` (the views), the RPT card in
  `docs/MODULE_BOUNDARIES.md`, `docs/API.md` (RPT), `docs/OPERATIONS.md` (`DASHBOARD_CACHE_SECONDS`).

## Verification

`src/modules/rpt/domain/finance.spec.ts`, `report-parameters` and `schedules` specs (exact values, the signs, a line's
base once, the largest amount); `test/integration/rpt/statement-exports.integration.spec.ts` (the VAT return per levy
against the journal lines and the trial balance, the base against the documents, each statement file against its
operation row for row, the exception file against the reader's report with and without the investor books, every wrong
role, files only, scheduled once); `test/integration/rpt/dashboard-reporting.integration.spec.ts` (the reporting role
losing a view breaks the dashboard, the cache and its scope, the exceptions as the report has them);
`test/contract/b12c10/vat-return-exports.contract.spec.ts`.
