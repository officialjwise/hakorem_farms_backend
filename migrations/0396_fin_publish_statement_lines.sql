-- 0396_fin_publish_statement_lines
-- B12 continued 10 (CR-061, CR-062 point 1, ADR-0106, ADR-0107, ADR-0109): the ledger published for the reporting
-- connection, so the statement exports and the VAT return read FIN's figures on hk_report and apply FIN's own pure rules
-- (profitAndLoss, balanceSheet, trialBalance) to them, as the screens do, never FIN's tables.
--   fin.pub_account            each live account: code, name, type, cash flow category, the subledger it breaks down by
--   fin.pub_accounting_period  each period's dates and status (a LOCKED or CLOSED period is read from its balances)
--   fin.pub_period_balance     a locked or closed period's balances by account, branch and closing flag
--   fin.pub_journal_line       each journal line with its entry's period and kind, and the levy a tax line names
-- Nothing here names a person, a customer or a supplier: a line's subledger party is published only when it is a levy.
-- Data category: CONFIDENTIAL (DC-09): trading figures.
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW fin.pub_account AS
SELECT a.id, a.code, a.name, a.type, a.cash_flow_category, a.subledger_kind
  FROM fin.account a
 WHERE a.deleted_at IS NULL;

CREATE VIEW fin.pub_accounting_period AS
SELECT p.id, p.start_date, p.end_date, p.status
  FROM fin.accounting_period p;

CREATE VIEW fin.pub_period_balance AS
SELECT b.period_id, b.account_id, b.branch_id, b.is_closing, b.debit_total_pesewas, b.credit_total_pesewas
  FROM fin.period_balance b;

CREATE VIEW fin.pub_journal_line AS
SELECT l.journal_entry_id, l.line_no, l.account_id, l.side, l.amount_pesewas, l.branch_id, l.posting_date,
       e.period_id, e.kind AS entry_kind,
       CASE WHEN s.kind = 'TAX_LEVY' THEN s.ref_id END AS tax_levy_id
  FROM fin.journal_line l
  JOIN fin.journal_entry e ON e.id = l.journal_entry_id
  LEFT JOIN fin.subledger_party s ON s.id = l.subledger_party_id;

GRANT SELECT ON fin.pub_account, fin.pub_accounting_period, fin.pub_period_balance, fin.pub_journal_line TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW fin.pub_journal_line;
DROP VIEW fin.pub_period_balance;
DROP VIEW fin.pub_accounting_period;
DROP VIEW fin.pub_account;
