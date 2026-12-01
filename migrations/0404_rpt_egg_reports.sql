-- 0404_rpt_egg_reports
-- B12 continued 11 (CR-060, ADR-0106, ADR-0110, A-424 to A-427): the four egg reports join the definitions.
--   EGG_SALES_BY_SHOP     FINANCIAL, a period and an optional branch; rpt.report.read, as the sales summary
--   EGG_CRATE_MARGIN      FINANCIAL, a period and an optional branch; cst.margin.read, as CST's margin (cost beside price)
--   EGG_BREAKAGE          OPERATIONAL, a period and an optional branch; rpt.report.operational, as the stock reports
--   EGG_STOCK_VALUATION   OPERATIONAL, as of today (optional to) and an optional branch; rpt.report.operational
-- Each still needs rpt.report.read, and rpt.report.export to export; on screen, PDF and XLSX; none is bulk by
-- definition (an export of more than 100 rows still is, A-406).
-- Data category: INTERNAL (DC-08): definitions only.
-- Rollback: tested (`pnpm db:rollback`) before the first run of these codes; afterwards forward fix only (runs name them).

-- migrate:up
INSERT INTO rpt.report_definition (code, name, category, permission_code, export_permission_code, parameters, is_bulk, formats) VALUES
  ('EGG_SALES_BY_SHOP', 'Eggs sold by shop and channel', 'FINANCIAL', 'rpt.report.read', 'rpt.report.export', '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false, ARRAY['SCREEN', 'PDF', 'XLSX']),
  ('EGG_CRATE_MARGIN', 'Egg margin per crate after breakage', 'FINANCIAL', 'cst.margin.read', 'rpt.report.export', '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false, ARRAY['SCREEN', 'PDF', 'XLSX']),
  ('EGG_BREAKAGE', 'Egg breakage by stage and reason', 'OPERATIONAL', 'rpt.report.operational', 'rpt.report.export', '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false, ARRAY['SCREEN', 'PDF', 'XLSX']),
  ('EGG_STOCK_VALUATION', 'Eggs on hand at cost', 'OPERATIONAL', 'rpt.report.operational', 'rpt.report.export', '{"type": "object", "properties": {"to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}}', false, ARRAY['SCREEN', 'PDF', 'XLSX']);

-- migrate:down
DELETE FROM rpt.report_definition WHERE code IN ('EGG_SALES_BY_SHOP', 'EGG_CRATE_MARGIN', 'EGG_BREAKAGE', 'EGG_STOCK_VALUATION');
