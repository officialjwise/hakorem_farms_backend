# ADR-0114: The accounting export reads a locked period through FIN's door, ties to the trial balance, and is one export per period version

- **Status:** Proposed (the owner reviews A-442 to A-444)
- **Date:** 2026-12-01
- **Session:** B12 continued 15
- **Deciders:** backend track; the owner reviews A-442 to A-444

## Context

FR-API-012 asks for a file of journals for a period in a neutral format, made through the accounting export port
(FR-API-011), idempotent by range and version, audited with its row count, whose debit and credit totals are equal and
equal the trial balance for the range; no named package's adapter is built (BL-039). The opener adds: read FIN only
through its published views (a new view is additive), store and hash the file (`api.accounting_export`, LEDGER), a
step-up permission, and a test that ties the file to the trial balance against an exact hand total. Four questions are
open: how API, a layer-11 module, reads FIN's journal without breaking the published-view rule; which periods may be
exported, given that "running it twice returns the same export" while an open period keeps taking postings; what
"version" means in "idempotent by range and version"; and what a neutral file carries.

## Options considered

1. **API selects from FIN's `pub_` views itself.** The schema-name check allows `pub_` views to CST and RPT only
   (`publishedViewReaders`, MODULE_BOUNDARIES section 7); widening it is a boundary decision the export does not need.
2. **API reads through FIN's door, which reads FIN's own published views.** API already imports FIN for this
   (MODULE_BOUNDARIES, API card). FIN gains two views and a read-only class; nothing outside FIN names a FIN object.
3. **Export any period, idempotent by request key only.** The same period exported twice from an open period gives two
   different files, so "running it twice returns the same export" holds only by accident.
4. **Export only a LOCKED or CLOSED period, one export per period, scope, format and period version.** Nothing posts
   into a locked period; the period's `version` moves on every lock, close and reopen, so a fixed version is a fixed
   set of lines, and a reopened and relocked period exports anew.

## Decision

Options 2 and 4.

- **Reading.** FIN publishes `fin.pub_period_ref` (year, number, dates, status, version) and
  `fin.pub_journal_export_line` (each line with its entry's number, date, kind, event and period, and the account's code
  and name; no party, memo or description), granted to `hk_app` only (migration 0411). FIN's `JournalExportSource` reads
  them (`periodIn`, `linesIn`) and answers the trial balance's totals for a range exactly as `getTrialBalance` does
  (`trialBalanceTotalsIn`). API imports it through FIN's `index.ts`; `publishedViewReaders` stays CST and RPT.
- **Which periods** (A-442). LOCKED or CLOSED only; anything else is 422 `ACCOUNTING_EXPORT_INVALID`
  (`PERIOD_NOT_LOCKED`).
- **Idempotent** by period, scope (every branch, or one), format and period version (`uq_accounting_export_version`):
  asking again answers the same export with the same file and hash; the request's `Idempotency-Key` replays as usual.
  The lines are read and the file made in a read-committed transaction (a period's whole journal read at serializable
  isolation would take a relation-wide predicate lock and make the farm's postings conflict, ADR-0005; nothing posts
  into a LOCKED or CLOSED period); the file is written to the object store outside any transaction (ADR-0044); a second,
  serializable transaction checks the period's version again (422 `PERIOD_CHANGED` if it moved: a reopen), registers
  the file and inserts the row by point reads only.
- **Ties, or nothing is stored.** The file's debits and credits are summed from its lines; over every branch they must
  equal each other, and on every scope each must equal FIN's trial balance for the period and scope to the pesewa.
  Otherwise the answer is 422 with each rule broken, an error is logged, and nothing is stored (never a file that
  disagrees with the books). The row keeps the totals; the database refuses a farm-wide row whose sides differ.
- **The port** (FR-API-011). `AccountingExportAdapter` (`format`, `contentType`, `extension`, `render(lines)`), pure,
  selected by the request's `format` among the adapters the module is configured with. The first and only adapter is
  `CSV_GENERIC_JOURNAL` version 1: one row per journal line, columns `entry_no`, `posting_date`, `entry_kind`,
  `event_code`, `line_no`, `account_code`, `account_name`, `branch_code`, `debit`, `credit` (cedis to the pesewa by
  integer division, 0.00 on the other side) and `currency`, through the platform's CSV writer (UTF-8 with a byte order
  mark, CRLF, every cell neutralised against formula injection). Like ADR-0113's resolver and transport it is an adapter
  port of the API module, not an inter-module port; MODULE_BOUNDARIES section 6 is unchanged.
- **Who** (A-443). `api.accounting_export.read` and `api.accounting_export.create` (step-up) for the Owner and the
  Accountant. Making one needs the permission whole-branch at the branch named, or at every branch the period's lines
  name; a reader lists only exports whose every branch (`branch_ids`) they hold. No integration's key can hold either
  permission (ADR-0112: API's own permissions are `ADMINISTRATION`).
- **Audit** (A-444). Every answer that hands an export out, a repeat included (not an idempotent replay), is audited
  `EXPORT` with the row count, `bulk: true` (a period's whole ledger), the format, the period and its version; the daily
  exception report raises it as `BULK_EXPORT` (REVIEW) with abuse cases 9 and 83.

## Consequences

- An accountant locks the month before exporting it; the export of the current month waits for its lock.
- A period reopened (A-188) and locked again exports as a new export; the earlier one stays, as the record of what left.
- An object written for an export whose second transaction then finds the same export already made (two people at once)
  is left unregistered, as RPT's are: no row refers to it and nothing serves it.
- No customer, supplier, investor or staff name leaves in the file; a package that needs subledger detail is BL-140.
