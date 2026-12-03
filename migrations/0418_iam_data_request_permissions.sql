-- 0418_iam_data_request_permissions
-- B13 continued 5 (FR-AUD-009, FR-AUD-010, ADR-0017, ADR-0121, contract x-permission): the permissions over retention
-- and data-subject requests, granted to no role here (0419 grants them). Changing a retention policy needs a fresh
-- step-up (the contract's x-requires-step-up; abuse case 88), and so does approving a deletion asked for by someone
-- else (`aud.data_request.approve`, the checker of DATA_DELETION; abuse case 87). Carrying out a request (an export
-- released, a deletion asked for, a correction recorded) also needs a fresh step-up (abuse case 86, SEC-009), so it is a
-- permission of its own, `aud.data_request.process`, and the contract's x-requires-step-up agrees with it (CR-007).
-- The approval policy (ADR-0017): every deletion, whatever it is, needs a different person holding
-- `aud.data_request.approve`, with a step-up within five minutes.
-- Data category: none (lookup rows).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
INSERT INTO iam.permission (code, module, description, requires_step_up) VALUES
  ('aud.retention.read', 'aud', 'Read the data retention policies', false),
  ('aud.retention.manage', 'aud', 'Change a data retention policy''s period, action or legal basis', true),
  ('aud.data_request.read', 'aud', 'Read data-subject requests (access, correction and deletion of personal data)', false),
  ('aud.data_request.manage', 'aud', 'Log a data-subject request, record the requester''s identity or reject it', false),
  ('aud.data_request.process', 'aud', 'Carry out a verified data-subject request: release an export, ask for a deletion or record a correction', true),
  ('aud.data_request.approve', 'aud', 'Approve a deletion of a person''s data asked for by someone else', true);

INSERT INTO iam.approval_policy (id, kind, branch_id, threshold_pesewas, approver_permission, requires_evidence, requires_step_up, created_by, updated_by) VALUES
  ('01900000-0000-7000-8000-000000000720', 'DATA_DELETION', NULL, 0, 'aud.data_request.approve', false, true,
   '01900000-0000-7000-8000-000000000001', '01900000-0000-7000-8000-000000000001');

-- migrate:down
DELETE FROM iam.approval_policy WHERE id = '01900000-0000-7000-8000-000000000720';
DELETE FROM iam.role_permission WHERE permission_code IN ('aud.retention.read', 'aud.retention.manage', 'aud.data_request.read', 'aud.data_request.manage', 'aud.data_request.process', 'aud.data_request.approve');
DELETE FROM iam.permission WHERE code IN ('aud.retention.read', 'aud.retention.manage', 'aud.data_request.read', 'aud.data_request.manage', 'aud.data_request.process', 'aud.data_request.approve');
