-- 0417_aud_retention_and_data_requests
-- B13 continued 5 (FR-AUD-009, FR-AUD-010, ADR-0022, ADR-0121; docs/data-model/aud.md; COMPLIANCE sections 5.3, 5.5
-- and 7; DATA_CLASSIFICATION section 4.2 and limits L-1 to L-3): AUD's schema and its three tables.
--   aud.retention_policy      MASTER: how long a category of data is kept and what happens after. Seeded here with
--                             the periods of DATA_CLASSIFICATION section 4.2 (A-475).
--   aud.retention_run         LEDGER, insert-only: one run of the retention job over one policy.
--   aud.data_subject_request  DOCUMENT: a person's request to export, correct or delete their data; frozen once
--                             COMPLETED or REJECTED.
-- Rules held here (abuse cases 86 to 88):
--   ck_retention_policy_statutory   a category a deletion request cannot remove (a statutory or integrity duty) is
--                                   kept at least 84 months and only archived offline or kept, never purged or
--                                   anonymised (COMPLIANCE section 7, L-3)
--   trg_retention_policy_guard      a policy's category, classification and whether it blocks a deletion request never
--                                   change; none is soft-deleted
--   ck_data_request_released        an export or a deletion is COMPLETED only after a person recorded the requester's
--                                   identity; an export COMPLETED names its file; a deletion COMPLETED names its
--                                   approval and when the subject's key was destroyed; only a deletion names an
--                                   approval or a destroyed key
--   ck_data_request_rejected        a rejection carries its reason, and only a rejection does
--   ck_data_request_verified        the identity fields are set together
--   uq_data_request_open            one open request of a kind per subject at a time (Act 843 section 35(13))
-- Data category: CONFIDENTIAL (DC-14 for the policies; the requests name a subject by id and the staff who handled them;
-- the identity note is free text for how identity was checked, never the evidence itself).
-- Rollback: tested (`pnpm db:rollback`) before the first request; afterwards forward fix only (the requests are the
-- evidence that the business answered them).

-- migrate:up
CREATE SCHEMA aud AUTHORIZATION hk_owner;
REVOKE ALL ON SCHEMA aud FROM PUBLIC;
GRANT USAGE ON SCHEMA aud TO hk_app, hk_worker;

CREATE TABLE aud.retention_policy (
  id                      uuid PRIMARY KEY,
  data_category           text NOT NULL CONSTRAINT ck_retention_policy_category CHECK (data_category ~ '^[A-Z][A-Z_]{2,39}$'),
  classification          text NOT NULL CONSTRAINT ck_retention_policy_classification CHECK (classification IN ('PUBLIC', 'INTERNAL', 'CONFIDENTIAL', 'RESTRICTED')),
  retain_months           integer NOT NULL CONSTRAINT ck_retention_policy_months CHECK (retain_months BETWEEN 1 AND 1200),
  action_after            text NOT NULL CONSTRAINT ck_retention_policy_action CHECK (action_after IN ('PURGE', 'ANONYMISE', 'ARCHIVE_OFFLINE', 'KEEP')),
  legal_basis             text NOT NULL CONSTRAINT ck_retention_policy_basis CHECK (length(btrim(legal_basis)) BETWEEN 1 AND 300),
  blocks_deletion_request boolean NOT NULL,
  version                 integer NOT NULL DEFAULT 1,
  created_at              timestamptz NOT NULL,
  created_by              uuid NOT NULL CONSTRAINT fk_retention_policy_created_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  updated_at              timestamptz NOT NULL,
  updated_by              uuid NOT NULL CONSTRAINT fk_retention_policy_updated_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  deleted_at              timestamptz NULL,
  deleted_by              uuid NULL CONSTRAINT fk_retention_policy_deleted_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  delete_reason           text NULL,
  CONSTRAINT ck_retention_policy_soft_delete CHECK ((deleted_at IS NULL) = (deleted_by IS NULL) AND (deleted_at IS NULL) = (delete_reason IS NULL)),
  CONSTRAINT ck_retention_policy_statutory CHECK (NOT blocks_deletion_request OR (retain_months >= 84 AND action_after IN ('ARCHIVE_OFFLINE', 'KEEP')))
);
COMMENT ON TABLE aud.retention_policy IS 'class=MASTER';
CREATE UNIQUE INDEX uq_retention_policy_category ON aud.retention_policy (data_category) WHERE deleted_at IS NULL;
CREATE TRIGGER trg_retention_policy_version BEFORE UPDATE ON aud.retention_policy
  FOR EACH ROW EXECUTE FUNCTION platform.touch_version();

CREATE FUNCTION aud.retention_policy_guard() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.data_category IS DISTINCT FROM OLD.data_category OR NEW.classification IS DISTINCT FROM OLD.classification
     OR NEW.blocks_deletion_request IS DISTINCT FROM OLD.blocks_deletion_request OR NEW.deleted_at IS NOT NULL
     OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'aud.retention_policy: only the period, the action and the legal basis of a policy change'
      USING ERRCODE = 'HK004', CONSTRAINT = 'ck_retention_policy_fixed';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_retention_policy_guard BEFORE UPDATE ON aud.retention_policy
  FOR EACH ROW EXECUTE FUNCTION aud.retention_policy_guard();

CREATE TABLE aud.retention_run (
  id                  uuid PRIMARY KEY,
  retention_policy_id uuid NOT NULL CONSTRAINT fk_retention_run_policy REFERENCES aud.retention_policy (id) ON DELETE RESTRICT,
  cutoff              timestamptz NOT NULL,
  rows_affected       integer NOT NULL CONSTRAINT ck_retention_run_rows CHECK (rows_affected >= 0),
  action_taken        text NOT NULL CONSTRAINT ck_retention_run_action CHECK (action_taken IN ('PURGE', 'ANONYMISE')),
  recorded_at         timestamptz NOT NULL,
  actor_id            uuid NOT NULL CONSTRAINT fk_retention_run_actor REFERENCES iam.principal (id) ON DELETE RESTRICT,
  CONSTRAINT ck_retention_run_cutoff CHECK (cutoff < recorded_at)
);
COMMENT ON TABLE aud.retention_run IS 'class=LEDGER';
CREATE INDEX ix_retention_run_policy ON aud.retention_run (retention_policy_id, recorded_at);
CREATE TRIGGER trg_retention_run_immutable BEFORE UPDATE OR DELETE ON aud.retention_run
  FOR EACH ROW EXECUTE FUNCTION platform.reject_change();
CREATE TRIGGER trg_retention_run_no_truncate BEFORE TRUNCATE ON aud.retention_run
  FOR EACH STATEMENT EXECUTE FUNCTION platform.reject_change();

CREATE TABLE aud.data_subject_request (
  id                       uuid PRIMARY KEY CONSTRAINT fk_data_request_document REFERENCES platform.business_document (id) ON DELETE RESTRICT,
  request_no               text NULL CONSTRAINT uq_data_request_no UNIQUE,
  kind                     text NOT NULL CONSTRAINT ck_data_request_kind CHECK (kind IN ('EXPORT', 'DELETION', 'CORRECTION')),
  subject_type             text NOT NULL CONSTRAINT ck_data_request_subject_type CHECK (subject_type IN ('CUSTOMER', 'SUPPLIER', 'INVESTOR', 'STAFF')),
  subject_id               uuid NOT NULL,
  received_at              timestamptz NOT NULL,
  received_via             text NOT NULL CONSTRAINT ck_data_request_via CHECK (length(btrim(received_via)) BETWEEN 1 AND 200),
  note                     text NULL CONSTRAINT ck_data_request_note CHECK (length(btrim(note)) BETWEEN 1 AND 1000),
  due_by                   date NOT NULL,
  identity_verified_by     uuid NULL CONSTRAINT fk_data_request_verified_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  identity_verified_at     timestamptz NULL,
  identity_method          text NULL CONSTRAINT ck_data_request_identity_method CHECK (identity_method IN ('REGISTERED_PHONE_CODE', 'PHOTO_ID_IN_PERSON', 'REGISTERED_EMAIL_LINK')),
  identity_note            text NULL CONSTRAINT ck_data_request_identity_note CHECK (length(btrim(identity_note)) BETWEEN 1 AND 500),
  approval_request_id      uuid NULL CONSTRAINT fk_data_request_approval REFERENCES iam.approval_request (id) ON DELETE RESTRICT,
  retained_categories      text[] NOT NULL DEFAULT '{}' CONSTRAINT ck_data_request_retained CHECK (array_position(retained_categories, NULL) IS NULL),
  export_file_id           uuid NULL CONSTRAINT fk_data_request_export_file REFERENCES platform.stored_file (id) ON DELETE RESTRICT,
  subject_key_destroyed_at timestamptz NULL,
  completed_at             timestamptz NULL,
  completed_by             uuid NULL CONSTRAINT fk_data_request_completed_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  rejection_reason         text NULL CONSTRAINT ck_data_request_rejection CHECK (length(btrim(rejection_reason)) BETWEEN 1 AND 500),
  status                   text NOT NULL CONSTRAINT ck_data_request_status CHECK (status IN ('RECEIVED', 'VERIFYING', 'PENDING_APPROVAL', 'IN_PROGRESS', 'COMPLETED', 'REJECTED')),
  branch_id                uuid NOT NULL CONSTRAINT fk_data_request_branch REFERENCES mdm.branch (id) ON DELETE RESTRICT,
  version                  integer NOT NULL DEFAULT 1,
  created_at               timestamptz NOT NULL,
  created_by               uuid NOT NULL CONSTRAINT fk_data_request_created_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  updated_at               timestamptz NOT NULL,
  updated_by               uuid NOT NULL CONSTRAINT fk_data_request_updated_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  CONSTRAINT ck_data_request_due CHECK (due_by >= (received_at AT TIME ZONE 'Africa/Accra')::date),
  CONSTRAINT ck_data_request_verified CHECK (
    (identity_verified_by IS NULL) = (identity_verified_at IS NULL)
    AND (identity_verified_by IS NULL) = (identity_method IS NULL)
    AND (identity_verified_by IS NULL) = (identity_note IS NULL)),
  CONSTRAINT ck_data_request_completed CHECK ((status = 'COMPLETED') = (completed_at IS NOT NULL) AND (completed_at IS NULL) = (completed_by IS NULL)),
  CONSTRAINT ck_data_request_released CHECK (
    (status NOT IN ('PENDING_APPROVAL', 'IN_PROGRESS', 'COMPLETED') OR identity_verified_by IS NOT NULL)
    AND (kind = 'EXPORT' OR export_file_id IS NULL)
    AND (kind <> 'EXPORT' OR status <> 'COMPLETED' OR export_file_id IS NOT NULL)
    AND (kind = 'DELETION' OR (approval_request_id IS NULL AND subject_key_destroyed_at IS NULL AND cardinality(retained_categories) = 0))
    AND (kind <> 'DELETION' OR status NOT IN ('PENDING_APPROVAL', 'COMPLETED') OR approval_request_id IS NOT NULL)
    AND (kind <> 'DELETION' OR (status = 'COMPLETED') = (subject_key_destroyed_at IS NOT NULL))),
  CONSTRAINT ck_data_request_rejected CHECK ((status = 'REJECTED') = (rejection_reason IS NOT NULL))
);
COMMENT ON TABLE aud.data_subject_request IS 'class=DOCUMENT';
CREATE INDEX ix_data_request_list ON aud.data_subject_request (id DESC);
CREATE INDEX ix_data_request_subject ON aud.data_subject_request (subject_type, subject_id);
CREATE UNIQUE INDEX uq_data_request_open ON aud.data_subject_request (subject_type, subject_id, kind)
  WHERE status IN ('RECEIVED', 'VERIFYING', 'PENDING_APPROVAL', 'IN_PROGRESS');
CREATE TRIGGER trg_data_request_version BEFORE UPDATE ON aud.data_subject_request
  FOR EACH ROW EXECUTE FUNCTION platform.touch_version();
CREATE TRIGGER trg_data_request_frozen BEFORE UPDATE ON aud.data_subject_request
  FOR EACH ROW EXECUTE FUNCTION platform.freeze_posted('COMPLETED,REJECTED');

REVOKE ALL ON ALL TABLES IN SCHEMA aud FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON aud.retention_policy, aud.data_subject_request TO hk_app, hk_worker;
GRANT SELECT, INSERT ON aud.retention_run TO hk_app, hk_worker;

-- The periods of DATA_CLASSIFICATION section 4.2 (A-475), by the system principal. A category a deletion request cannot
-- remove is kept 84 months and archived offline (COMPLIANCE section 7); the rest are the design defaults of 2026-11-13.
INSERT INTO aud.retention_policy (id, data_category, classification, retain_months, action_after, legal_basis, blocks_deletion_request, created_at, created_by, updated_at, updated_by)
SELECT p.id::uuid, p.category, p.classification, p.months, p.action, p.basis, p.blocks, now(), '01900000-0000-7000-8000-000000000001', now(), '01900000-0000-7000-8000-000000000001'
  FROM (VALUES
    ('01900000-0000-7000-8000-000000000701', 'FINANCIAL_DOCUMENT', 'CONFIDENTIAL', 84, 'ARCHIVE_OFFLINE', 'Tax records kept at least six years; destroyed only with the Commissioner-General''s written permission (COMPLIANCE section 7)', true),
    ('01900000-0000-7000-8000-000000000702', 'AUDIT_EVENT', 'CONFIDENTIAL', 84, 'ARCHIVE_OFFLINE', 'Evidence for disputes and the tax records; personal fields made unreadable by destroying the subject key (ADR-0022)', true),
    ('01900000-0000-7000-8000-000000000703', 'STOCK_RECORD', 'INTERNAL', 84, 'ARCHIVE_OFFLINE', 'Stock movements are accounting evidence (DC-10)', true),
    ('01900000-0000-7000-8000-000000000704', 'ORDER_HISTORY', 'CONFIDENTIAL', 84, 'ARCHIVE_OFFLINE', 'Orders, quotes and their address snapshots support the tax records (DC-21, DC-22)', true),
    ('01900000-0000-7000-8000-000000000705', 'DELIVERY_EVIDENCE', 'CONFIDENTIAL', 84, 'ARCHIVE_OFFLINE', 'Proof of delivery kept with the delivery note (DC-21, DC-34, limit L-1)', true),
    ('01900000-0000-7000-8000-000000000706', 'CUSTOMER_PROFILE', 'CONFIDENTIAL', 36, 'ANONYMISE', 'Contract; kept no longer than needed (Act 843 section 24), 36 months after the last order (DC-20)', false),
    ('01900000-0000-7000-8000-000000000707', 'CART', 'CONFIDENTIAL', 1, 'PURGE', 'Operational only: purged 30 days after the last update (DC-23)', false),
    ('01900000-0000-7000-8000-000000000708', 'IDEMPOTENCY_KEY', 'INTERNAL', 1, 'PURGE', 'Operational only: a replayed request is answered while its key lives (ADR-0014, DC-16)', false),
    ('01900000-0000-7000-8000-000000000709', 'NOTIFICATION_BODY', 'CONFIDENTIAL', 12, 'PURGE', 'Proof of what was sent, for 12 months (DC-29)', false),
    ('01900000-0000-7000-8000-000000000710', 'SESSION', 'CONFIDENTIAL', 12, 'ANONYMISE', 'Lockout and forensics, 12 months after the session expires (DC-27)', false),
    ('01900000-0000-7000-8000-000000000711', 'STAFF_ACCOUNT', 'CONFIDENTIAL', 12, 'ANONYMISE', 'Employment, 12 months after the account is disabled (DC-26)', false)
  ) AS p (id, category, classification, months, action, basis, blocks);

-- migrate:down
DROP TABLE aud.data_subject_request;
DROP TABLE aud.retention_run;
DROP TABLE aud.retention_policy;
DROP FUNCTION aud.retention_policy_guard();
DROP SCHEMA aud;
