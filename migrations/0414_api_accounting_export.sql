-- 0414_api_accounting_export
-- B12 continued 15 (FR-API-012, ADR-0114, A-442 to A-444): the accounting export.
--   api.accounting_export  LEDGER: one export of one locked or closed period's journals (every branch, or one), in
--                          one format, at one version of the period: the file it stored, its SHA-256, its row count
--                          and its debit and credit totals, which equalled the period's trial balance when it was made;
--                          `branch_ids`, the branches its lines name, so only a reader holding every one sees it (A-443).
-- Rules held here: one export per period, branch (or every branch), format and period version
-- (uq_accounting_export_version), so the same request made twice answers the same export; a farm-wide export's debits
-- equal its credits (one branch's need not: a line's branch is a dimension, ADR-0003); totals and row count never
-- negative, and nil exactly when there are no rows; one branch's export covers that branch alone; the hash is 32 bytes; insert-only.
-- Data category: CONFIDENTIAL (DC-09): trading figures; no personal data.
-- Rollback: tested (`pnpm db:rollback`) before the first export; afterwards forward fix only (the rows are the audit of
-- what left the system).

-- migrate:up
CREATE TABLE api.accounting_export (
  id                   uuid PRIMARY KEY,
  branch_id            uuid NULL CONSTRAINT fk_accounting_export_branch REFERENCES mdm.branch (id) ON DELETE RESTRICT,
  branch_ids           uuid[] NOT NULL CONSTRAINT ck_accounting_export_branch_ids CHECK (array_position(branch_ids, NULL) IS NULL),
  period_ref           uuid NOT NULL CONSTRAINT fk_accounting_export_period REFERENCES fin.accounting_period (id) ON DELETE RESTRICT,
  period_version       integer NOT NULL CONSTRAINT ck_accounting_export_period_version CHECK (period_version >= 1),
  format               text NOT NULL CONSTRAINT ck_accounting_export_format CHECK (format IN ('CSV_GENERIC_JOURNAL')),
  entries_count        integer NOT NULL CONSTRAINT ck_accounting_export_entries CHECK (entries_count >= 0),
  debit_total_pesewas  platform.pesewas NOT NULL,
  credit_total_pesewas platform.pesewas NOT NULL,
  file_id              uuid NOT NULL CONSTRAINT fk_accounting_export_file REFERENCES platform.stored_file (id) ON DELETE RESTRICT,
  content_hash         bytea NOT NULL CONSTRAINT ck_accounting_export_hash CHECK (octet_length(content_hash) = 32),
  recorded_at          timestamptz NOT NULL,
  actor_id             uuid NOT NULL CONSTRAINT fk_accounting_export_actor REFERENCES iam.principal (id) ON DELETE RESTRICT,
  CONSTRAINT ck_accounting_export_one_branch CHECK (branch_id IS NULL OR branch_ids = ARRAY[branch_id]),
  CONSTRAINT ck_accounting_export_balanced CHECK (branch_id IS NOT NULL OR debit_total_pesewas = credit_total_pesewas),
  CONSTRAINT ck_accounting_export_empty CHECK ((entries_count = 0) = (debit_total_pesewas = 0 AND credit_total_pesewas = 0)),
  CONSTRAINT uq_accounting_export_version UNIQUE NULLS NOT DISTINCT (period_ref, branch_id, format, period_version)
);
COMMENT ON TABLE api.accounting_export IS 'class=LEDGER';
CREATE TRIGGER trg_accounting_export_immutable BEFORE UPDATE OR DELETE ON api.accounting_export
  FOR EACH ROW EXECUTE FUNCTION platform.reject_change();
CREATE TRIGGER trg_accounting_export_no_truncate BEFORE TRUNCATE ON api.accounting_export
  FOR EACH STATEMENT EXECUTE FUNCTION platform.reject_change();
REVOKE ALL ON api.accounting_export FROM PUBLIC;
GRANT SELECT, INSERT ON api.accounting_export TO hk_app;

-- migrate:down
DROP TABLE api.accounting_export;
