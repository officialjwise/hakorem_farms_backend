-- 0389_rpt_operational_reports
-- B12 continued 8 (FR-RPT-002, ADR-0106, A-405, A-411 to A-415): the six operational reports join the definitions, each
-- answered by runReport from its module's published views on the reporting connection. Every one is OPERATIONAL, so it
-- needs rpt.report.operational (the Owner and the Manager) with rpt.report.read; none is bulk by definition (an export
-- of more than 100 rows still is, A-406).
--   STOCK_ON_HAND, AGEING_STOCK  as of today (optional to, today only) and an optional branch
--   EXPIRING_LOTS                a window of expiry dates and an optional branch
--   MORTALITY_RATE, FEED_CONVERSION, DELIVERY_PERFORMANCE  a period and an optional branch
-- Data category: INTERNAL (DC-08): definitions only.
-- Rollback: tested (`pnpm db:rollback`) before the first run of these codes; afterwards forward fix only (runs name them).

-- migrate:up
INSERT INTO rpt.report_definition (code, name, category, permission_code, export_permission_code, parameters, is_bulk) VALUES
  ('STOCK_ON_HAND', 'Stock on hand at cost', 'OPERATIONAL', 'rpt.report.operational', 'rpt.report.export', '{"type": "object", "properties": {"to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}}', false),
  ('AGEING_STOCK', 'Ageing stock', 'OPERATIONAL', 'rpt.report.operational', 'rpt.report.export', '{"type": "object", "properties": {"to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}}', false),
  ('EXPIRING_LOTS', 'Expiring lots', 'OPERATIONAL', 'rpt.report.operational', 'rpt.report.export', '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false),
  ('MORTALITY_RATE', 'Mortality per 1,000 head-days', 'OPERATIONAL', 'rpt.report.operational', 'rpt.report.export', '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false),
  ('FEED_CONVERSION', 'Feed conversion by pen and batch', 'OPERATIONAL', 'rpt.report.operational', 'rpt.report.export', '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false),
  ('DELIVERY_PERFORMANCE', 'Deliveries on time by driver', 'OPERATIONAL', 'rpt.report.operational', 'rpt.report.export', '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false);

-- migrate:down
DELETE FROM rpt.report_definition WHERE code IN ('STOCK_ON_HAND', 'AGEING_STOCK', 'EXPIRING_LOTS', 'MORTALITY_RATE', 'FEED_CONVERSION', 'DELIVERY_PERFORMANCE');
