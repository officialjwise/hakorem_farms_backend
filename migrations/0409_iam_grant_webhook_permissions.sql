-- 0409_iam_grant_webhook_permissions
-- B12 continued 14 (FR-API-008, A-439): who manages integrations' webhooks. As with integrations and their keys
-- (0406), the Owner and the Manager read and manage them; managing needs a fresh step-up, asked by the policy engine.
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by)
SELECT r.id, p.code, '01900000-0000-7000-8000-000000000001', '01900000-0000-7000-8000-000000000001'
  FROM iam.role r
  JOIN (VALUES ('OWNER', 'api.webhook.read'), ('OWNER', 'api.webhook.manage'),
               ('MANAGER', 'api.webhook.read'), ('MANAGER', 'api.webhook.manage')) AS p (role, code) ON p.role = r.code
 WHERE r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- migrate:down
DELETE FROM iam.role_permission WHERE permission_code IN ('api.webhook.read', 'api.webhook.manage');
