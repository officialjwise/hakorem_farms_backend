-- 0393_iam_grant_rpt_schedule_permissions
-- B12 continued 9 (FR-RPT-006, A-419): who schedules reports. FR-RPT-006's actors are the Owner and the Accountant:
-- they schedule and change schedules; the Manager, who runs the operational reports, reads the schedules too. A
-- schedule still delivers only what each recipient may run and export when it runs (rpt.report.*).
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by)
SELECT r.id, p.code, '01900000-0000-7000-8000-000000000001', '01900000-0000-7000-8000-000000000001'
  FROM iam.role r
  JOIN (VALUES ('OWNER', 'rpt.schedule.read'), ('OWNER', 'rpt.schedule.manage'),
               ('ACCOUNTANT', 'rpt.schedule.read'), ('ACCOUNTANT', 'rpt.schedule.manage'),
               ('MANAGER', 'rpt.schedule.read')) AS p (role, code) ON p.role = r.code
 WHERE r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- migrate:down
DELETE FROM iam.role_permission WHERE permission_code IN ('rpt.schedule.read', 'rpt.schedule.manage');
