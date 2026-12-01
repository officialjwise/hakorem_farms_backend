-- 0411_fin_publish_journal_export
-- B12 continued 15 (FR-API-012, ADR-0114, A-442): the ledger published for the accounting export, read by FIN's own
-- `JournalExportSource` (FIN's door, which API imports), never by another module's SQL (publishedViewReaders stays CST
-- and RPT).
--   fin.pub_period_ref           each period's year, number, dates, status and version: a LOCKED or CLOSED period's
--                                lines cannot change until its version moves (a reopen, a close)
--   fin.pub_journal_export_line  each journal line with its entry's number, date, kind, event and period, and the
--                                account's code and name, in pesewas and a side
-- Nothing here names a person, a customer or a supplier: no subledger party, no memo, no entry description (a manual
-- journal's description is free text, A-442).
-- Data category: CONFIDENTIAL (DC-09): trading figures.
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW fin.pub_period_ref AS
SELECT p.id, p.fiscal_year, p.period_no, p.start_date, p.end_date, p.status, p.version
  FROM fin.accounting_period p;

CREATE VIEW fin.pub_journal_export_line AS
SELECT e.period_id, e.entry_no, e.posting_date, e.kind AS entry_kind, e.event_code,
       l.journal_entry_id, l.line_no, a.code AS account_code, a.name AS account_name, l.branch_id, l.side, l.amount_pesewas
  FROM fin.journal_line l
  JOIN fin.journal_entry e ON e.id = l.journal_entry_id
  JOIN fin.account a ON a.id = l.account_id;

REVOKE ALL ON fin.pub_period_ref, fin.pub_journal_export_line FROM PUBLIC;
GRANT SELECT ON fin.pub_period_ref, fin.pub_journal_export_line TO hk_app;

-- migrate:down
DROP VIEW fin.pub_journal_export_line;
DROP VIEW fin.pub_period_ref;
