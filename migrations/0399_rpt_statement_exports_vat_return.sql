-- 0399_rpt_statement_exports_vat_return
-- B12 continued 10 (CR-061, CR-062 point 1, ADR-0106, ADR-0109, A-421, A-422): the VAT return and the four exports of
-- the statements and the exception report join the definitions.
--   formats             a definition now names the formats it answers: SCREEN, PDF and XLSX for every report so far;
--                       the four exports PDF and XLSX only (their screens are the operations they mirror)
--   VAT_RETURN          FINANCIAL, a period and an optional branch; fin.report.read, as the ledger's figures it reads
--   PROFIT_AND_LOSS     FINANCIAL, from, to and an optional branch, as getProfitAndLoss; fin.report.read
--   BALANCE_SHEET       FINANCIAL, asOf and an optional branch, as getBalanceSheet; fin.report.read
--   TRIAL_BALANCE       FINANCIAL, from, to and an optional branch, as getTrialBalance; fin.report.read
--   DAILY_EXCEPTIONS    EXCEPTION, date and an optional branch, as getDailyExceptionReport; rpt.exceptions.read
-- Each still needs rpt.report.read, and rpt.report.export to export; none is bulk by definition (an export of more than
-- 100 rows still is, A-406).
-- Data category: INTERNAL (DC-08): definitions only.
-- Rollback: tested (`pnpm db:rollback`) before the first run of these codes; afterwards forward fix only (runs name them).

-- migrate:up
ALTER TABLE rpt.report_definition ADD COLUMN formats text[] NOT NULL DEFAULT ARRAY['SCREEN', 'PDF', 'XLSX']
  CONSTRAINT ck_report_definition_formats CHECK (cardinality(formats) BETWEEN 1 AND 3 AND formats <@ ARRAY['SCREEN', 'PDF', 'XLSX']);

INSERT INTO rpt.report_definition (code, name, category, permission_code, export_permission_code, parameters, is_bulk, formats) VALUES
  ('VAT_RETURN', 'VAT return: VAT, NHIL and GETFund', 'FINANCIAL', 'fin.report.read', 'rpt.report.export', '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false, ARRAY['SCREEN', 'PDF', 'XLSX']),
  ('PROFIT_AND_LOSS', 'Profit and loss', 'FINANCIAL', 'fin.report.read', 'rpt.report.export', '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false, ARRAY['PDF', 'XLSX']),
  ('BALANCE_SHEET', 'Balance sheet', 'FINANCIAL', 'fin.report.read', 'rpt.report.export', '{"type": "object", "properties": {"asOf": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["asOf"]}', false, ARRAY['PDF', 'XLSX']),
  ('TRIAL_BALANCE', 'Trial balance', 'FINANCIAL', 'fin.report.read', 'rpt.report.export', '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false, ARRAY['PDF', 'XLSX']),
  ('DAILY_EXCEPTIONS', 'Daily exception report', 'EXCEPTION', 'rpt.exceptions.read', 'rpt.report.export', '{"type": "object", "properties": {"date": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["date"]}', false, ARRAY['PDF', 'XLSX']);

-- migrate:down
DELETE FROM rpt.report_definition WHERE code IN ('VAT_RETURN', 'PROFIT_AND_LOSS', 'BALANCE_SHEET', 'TRIAL_BALANCE', 'DAILY_EXCEPTIONS');
ALTER TABLE rpt.report_definition DROP COLUMN formats;
