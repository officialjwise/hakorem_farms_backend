-- 0412_iam_accounting_export_permissions
-- B12 continued 15 (FR-API-012, ADR-0114): the two permissions over the accounting export, as contract/openapi.yaml
-- names them. Making an export takes a period's whole ledger out of the system, so it needs a fresh step-up (SEC-009:
-- bulk export). Both are API's own, so no integration's key can ever be given them (ADR-0112: `ADMINISTRATION`).
-- The permissions are granted to no role here; 0413 grants them.
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
INSERT INTO iam.permission (code, module, description, requires_step_up) VALUES
  ('api.accounting_export.read', 'api', 'List the accounting exports made of the ledger', false),
  ('api.accounting_export.create', 'api', 'Export a locked or closed period''s journals for an external accounting package', true);

-- migrate:down
DELETE FROM iam.role_permission WHERE permission_code IN ('api.accounting_export.read', 'api.accounting_export.create');
DELETE FROM iam.permission WHERE code IN ('api.accounting_export.read', 'api.accounting_export.create');
