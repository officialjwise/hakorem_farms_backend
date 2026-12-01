-- 0413_iam_grant_accounting_export_permissions
-- B12 continued 15 (FR-API-012, A-443): who exports the ledger. The SRS names the Accountant; the Owner holds every
-- financial permission. Both have a second factor, which the step-up needs. No other role.
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by)
SELECT r.id, p.code, '01900000-0000-7000-8000-000000000001', '01900000-0000-7000-8000-000000000001'
  FROM iam.role r
  JOIN (VALUES ('OWNER', 'api.accounting_export.read'), ('OWNER', 'api.accounting_export.create'),
               ('ACCOUNTANT', 'api.accounting_export.read'), ('ACCOUNTANT', 'api.accounting_export.create')) AS p (role, code) ON p.role = r.code
 WHERE r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- migrate:down
DELETE FROM iam.role_permission WHERE permission_code IN ('api.accounting_export.read', 'api.accounting_export.create');
