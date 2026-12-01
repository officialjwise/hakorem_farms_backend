-- 0406_iam_grant_api_permissions
-- B12 continued 13 (FR-API-007, A-432): who manages integrations and their keys. FR-API-007's actors are the Owner and
-- the Manager: both read and manage integrations and keys. Registering or changing an integration's scope and issuing
-- or rotating a key also need a fresh step-up, asked by the handler; no integration is given a reach its maker lacks
-- (ADR-0112).
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by)
SELECT r.id, p.code, '01900000-0000-7000-8000-000000000001', '01900000-0000-7000-8000-000000000001'
  FROM iam.role r
  JOIN (VALUES ('OWNER', 'iam.api_credential.read'), ('OWNER', 'iam.api_credential.manage'),
               ('OWNER', 'api.integration.read'), ('OWNER', 'api.integration.manage'),
               ('MANAGER', 'iam.api_credential.read'), ('MANAGER', 'iam.api_credential.manage'),
               ('MANAGER', 'api.integration.read'), ('MANAGER', 'api.integration.manage')) AS p (role, code) ON p.role = r.code
 WHERE r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- migrate:down
DELETE FROM iam.role_permission WHERE permission_code IN ('iam.api_credential.read', 'iam.api_credential.manage', 'api.integration.read', 'api.integration.manage');
