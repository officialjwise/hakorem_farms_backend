-- 0392_iam_rpt_schedule_permissions
-- B12 continued 9 (FR-RPT-006, ADR-0108): the report schedule permissions, as contract/openapi.yaml names them on
-- listReportSchedules, createReportSchedule and updateReportSchedule.
--   rpt.schedule.read    list the scheduled reports
--   rpt.schedule.manage  schedule a report, change or pause a schedule
-- Granted to no role here; 0393 grants them.
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
INSERT INTO iam.permission (code, module, description, requires_step_up) VALUES
  ('rpt.schedule.read', 'rpt', 'List the scheduled reports', false),
  ('rpt.schedule.manage', 'rpt', 'Schedule a report, or change or pause a schedule', false);

-- migrate:down
DELETE FROM iam.role_permission WHERE permission_code IN ('rpt.schedule.read', 'rpt.schedule.manage');
DELETE FROM iam.permission WHERE code IN ('rpt.schedule.read', 'rpt.schedule.manage');
