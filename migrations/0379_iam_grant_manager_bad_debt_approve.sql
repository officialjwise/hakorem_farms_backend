-- 0379_iam_grant_manager_bad_debt_approve
-- B12g (FR-WHL-012, the owner on 2026-11-25, A-402, ADR-0090 Amendments): "approval by an Owner or Manager who did
-- not raise it". The Manager approves a bad-debt write-off as well as the Owner; the makers stay the Accountant and the
-- Owner (no role gains whl.bad_debt.write_off). The maker never checks: IAM, WHL's handler and the database's
-- ck_bad_debt_write_off_request_checker and ck_bad_debt_write_off_checker refuse it whatever the role.
-- Data category: none (grants).
-- Rollback: tested (`pnpm db:rollback`); it takes back the Manager's grant only, the Owner's stays (0277).

-- migrate:up
INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by)
SELECT r.id, 'whl.bad_debt.approve', '01900000-0000-7000-8000-000000000001', '01900000-0000-7000-8000-000000000001'
  FROM iam.role r
 WHERE r.code = 'MANAGER' AND r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- migrate:down
DELETE FROM iam.role_permission rp USING iam.role r
 WHERE rp.role_id = r.id AND r.code = 'MANAGER' AND rp.permission_code = 'whl.bad_debt.approve';
