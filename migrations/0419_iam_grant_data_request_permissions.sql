-- 0419_iam_grant_data_request_permissions
-- B13 continued 5 (FR-AUD-009, FR-AUD-010, A-476): who handles retention and data-subject requests. The Owner and the
-- Accountant, who alone read the audit log (DATA_CLASSIFICATION DC-28) and both have a second factor, which the
-- step-ups need; two people, so a deletion's maker and checker can be different. Changing a retention policy is the
-- Owner's alone. No other role.
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by)
SELECT r.id, p.code, '01900000-0000-7000-8000-000000000001', '01900000-0000-7000-8000-000000000001'
  FROM iam.role r
  JOIN (VALUES ('OWNER', 'aud.retention.read'), ('OWNER', 'aud.retention.manage'), ('OWNER', 'aud.data_request.read'),
               ('OWNER', 'aud.data_request.manage'), ('OWNER', 'aud.data_request.process'), ('OWNER', 'aud.data_request.approve'),
               ('ACCOUNTANT', 'aud.retention.read'), ('ACCOUNTANT', 'aud.data_request.read'),
               ('ACCOUNTANT', 'aud.data_request.manage'), ('ACCOUNTANT', 'aud.data_request.process'),
               ('ACCOUNTANT', 'aud.data_request.approve')) AS p (role, code) ON p.role = r.code
 WHERE r.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- migrate:down
DELETE FROM iam.role_permission WHERE permission_code IN ('aud.retention.read', 'aud.retention.manage', 'aud.data_request.read', 'aud.data_request.manage', 'aud.data_request.process', 'aud.data_request.approve');
