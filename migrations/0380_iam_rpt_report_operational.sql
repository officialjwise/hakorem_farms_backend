-- 0380_iam_rpt_report_operational
-- B12 continued 7 (FR-RPT-002, FR-RPT-004, A-393, A-405): which reports a role runs. The parent session's reading of
-- A-393, "the Accountant for the financial reports": a FINANCIAL report needs rpt.report.read, which the Owner, the
-- Manager and the Accountant hold (0375); an OPERATIONAL report (the customer list now; stock, livestock and delivery
-- next) needs this permission as well, held by the Owner and the Manager only. Each report definition names the one
-- it needs (rpt.report_definition.permission_code).
--   rpt.report.operational  run an operational report (stock, livestock, deliveries, the customer list)
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
INSERT INTO iam.permission (code, module, description, requires_step_up) VALUES
  ('rpt.report.operational', 'rpt', 'Run an operational report: stock, livestock, deliveries and the customer list', false);

INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by)
SELECT r.id, p.code, '01900000-0000-7000-8000-000000000001', '01900000-0000-7000-8000-000000000001'
  FROM iam.role r JOIN (VALUES ('OWNER', 'rpt.report.operational'), ('MANAGER', 'rpt.report.operational')) AS p (role, code) ON p.role = r.code
 WHERE r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- migrate:down
DELETE FROM iam.role_permission WHERE permission_code = 'rpt.report.operational';
DELETE FROM iam.permission WHERE code = 'rpt.report.operational';
