-- 0408_iam_webhook_permissions
-- B12 continued 14 (FR-API-008 to FR-API-010, ADR-0113): the two permissions over integrations' outbound webhooks, as
-- contract/openapi.yaml names them. Managing an endpoint points the farm's events at a URL outside it, so every use of
-- api.webhook.manage needs a fresh step-up (A-439), as the integration and key permissions do (A-433).
-- The permissions are granted to no role here; 0409 grants them.
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
INSERT INTO iam.permission (code, module, description, requires_step_up) VALUES
  ('api.webhook.read', 'api', 'List the webhook endpoints of integrations and their deliveries, the dead letter queue included', false),
  ('api.webhook.manage', 'api', 'Add, change, pause and test webhook endpoints, and redeliver a dead delivery', true);

-- migrate:down
DELETE FROM iam.role_permission WHERE permission_code IN ('api.webhook.read', 'api.webhook.manage');
DELETE FROM iam.permission WHERE code IN ('api.webhook.read', 'api.webhook.manage');
