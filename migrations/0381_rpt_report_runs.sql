-- 0381_rpt_report_runs
-- B12 continued 7 (FR-RPT-004, FR-RPT-005, ADR-0023, ADR-0106, CR-018, CR-062): the reports themselves.
--   rpt.report_definition      LOOKUP: the reports that exist, who may run and export them, their parameters; the
--                              codes are those runReport answers (B12 continued 7: the sales, purchases and customer
--                              reports; the rest arrive with their own migration, A-405)
--   rpt.report_run             LEDGER: every run on screen and every export, with its row count, once finished
--   rpt.report_export_request  WORK: an export asked for and not yet made by the worker (QUEUED), its rows counted
--                              and its bulk decided when it was asked
-- Rules held here:
--   * a run's report is a defined one (fk), its format SCREEN, PDF or XLSX, its row count and duration never negative;
--   * an export run names its file, a screen run never does (ck_report_run_file), and a failed run has no file;
--   * runs are insert-only (platform.reject_change); a queued request is the worker's to take and remove;
--   * a request is QUEUED or RUNNING only, and RUNNING carries when it was taken (ck_report_export_request_taken).
-- Data category: CONFIDENTIAL (DC-09): parameters and counts only; no report row is stored here, so no customer's
-- contact detail outlives its file (A-407). A file is platform.stored_file's, purpose EXPORT.
-- Rollback: tested (`pnpm db:rollback`) before the first run; afterwards forward fix only (runs are the audit's record).

-- migrate:up
CREATE TABLE rpt.report_definition (
  code                   text PRIMARY KEY CONSTRAINT ck_report_definition_code CHECK (code ~ '^[A-Z][A-Z0-9_]{1,39}$'),
  name                   text NOT NULL CONSTRAINT ck_report_definition_name CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  category               text NOT NULL CONSTRAINT ck_report_definition_category CHECK (category IN ('OWNER', 'OPERATIONAL', 'FINANCIAL', 'EXCEPTION')),
  permission_code        text NOT NULL CONSTRAINT ck_report_definition_permission CHECK (permission_code ~ '^[a-z]+(\.[a-z_]+)+$'),
  export_permission_code text NOT NULL CONSTRAINT ck_report_definition_export_permission CHECK (export_permission_code ~ '^[a-z]+(\.[a-z_]+)+$'),
  parameters             jsonb NOT NULL CONSTRAINT ck_report_definition_parameters CHECK (jsonb_typeof(parameters) = 'object'),
  is_bulk                boolean NOT NULL DEFAULT false
);
COMMENT ON TABLE rpt.report_definition IS 'class=LOOKUP';

INSERT INTO rpt.report_definition (code, name, category, permission_code, export_permission_code, parameters, is_bulk) VALUES
  ('SALES_BY_CASHIER', 'Sales by cashier', 'FINANCIAL', 'rpt.report.read', 'rpt.report.export',
   '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false),
  ('SALES_SUMMARY', 'Sales by day, channel and payment method', 'FINANCIAL', 'rpt.report.read', 'rpt.report.export',
   '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false),
  ('PURCHASES', 'Purchases: goods received and supplier invoices', 'FINANCIAL', 'rpt.report.read', 'rpt.report.export',
   '{"type": "object", "properties": {"from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}, "branchId": {"type": "string", "format": "uuid"}}, "required": ["from", "to"]}', false),
  ('CUSTOMER_LIST', 'Customer list', 'OPERATIONAL', 'rpt.report.operational', 'rpt.report.export',
   '{"type": "object", "properties": {}}', true);

CREATE TABLE rpt.report_run (
  id            uuid PRIMARY KEY,
  report_code   text NOT NULL CONSTRAINT fk_report_run_definition REFERENCES rpt.report_definition (code) ON DELETE RESTRICT,
  schedule_id   uuid NULL,
  branch_id     uuid NULL CONSTRAINT fk_report_run_branch REFERENCES mdm.branch (id) ON DELETE RESTRICT,
  parameters    jsonb NOT NULL CONSTRAINT ck_report_run_parameters CHECK (jsonb_typeof(parameters) = 'object'),
  format        text NOT NULL CONSTRAINT ck_report_run_format CHECK (format IN ('SCREEN', 'PDF', 'XLSX')),
  status        text NOT NULL CONSTRAINT ck_report_run_status CHECK (status IN ('READY', 'FAILED')),
  failure_code  text NULL,
  row_count     integer NOT NULL CONSTRAINT ck_report_run_rows CHECK (row_count >= 0),
  is_bulk       boolean NOT NULL DEFAULT false,
  file_id       uuid NULL CONSTRAINT fk_report_run_file REFERENCES platform.stored_file (id) ON DELETE RESTRICT,
  duration_ms   integer NOT NULL CONSTRAINT ck_report_run_duration CHECK (duration_ms >= 0),
  data_as_of    timestamptz NOT NULL,
  requested_at  timestamptz NOT NULL,
  recorded_at   timestamptz NOT NULL DEFAULT platform.app_now(),
  actor_id      uuid NOT NULL CONSTRAINT fk_report_run_actor REFERENCES iam.principal (id) ON DELETE RESTRICT,
  CONSTRAINT ck_report_run_file CHECK (
    (format = 'SCREEN' AND file_id IS NULL)
    OR (format <> 'SCREEN' AND status = 'READY' AND file_id IS NOT NULL)
    OR (format <> 'SCREEN' AND status = 'FAILED' AND file_id IS NULL)),
  CONSTRAINT ck_report_run_failure CHECK ((status = 'FAILED') = (failure_code IS NOT NULL))
);
COMMENT ON TABLE rpt.report_run IS 'class=LEDGER';
CREATE INDEX ix_report_run_actor ON rpt.report_run (actor_id, id);
CREATE TRIGGER trg_report_run_immutable BEFORE UPDATE OR DELETE ON rpt.report_run
  FOR EACH ROW EXECUTE FUNCTION platform.reject_change();
CREATE TRIGGER trg_report_run_no_truncate BEFORE TRUNCATE ON rpt.report_run
  FOR EACH STATEMENT EXECUTE FUNCTION platform.reject_change();

CREATE TABLE rpt.report_export_request (
  id            uuid PRIMARY KEY,
  report_code   text NOT NULL CONSTRAINT fk_report_export_request_definition REFERENCES rpt.report_definition (code) ON DELETE RESTRICT,
  branch_id     uuid NULL CONSTRAINT fk_report_export_request_branch REFERENCES mdm.branch (id) ON DELETE RESTRICT,
  branch_ids    uuid[] NOT NULL,
  parameters    jsonb NOT NULL CONSTRAINT ck_report_export_request_parameters CHECK (jsonb_typeof(parameters) = 'object'),
  format        text NOT NULL CONSTRAINT ck_report_export_request_format CHECK (format IN ('PDF', 'XLSX')),
  counted_rows  integer NOT NULL CONSTRAINT ck_report_export_request_rows CHECK (counted_rows >= 0),
  is_bulk       boolean NOT NULL,
  status        text NOT NULL CONSTRAINT ck_report_export_request_status CHECK (status IN ('QUEUED', 'RUNNING')),
  taken_at      timestamptz NULL,
  data_as_of    timestamptz NOT NULL,
  requested_at  timestamptz NOT NULL,
  requested_by  uuid NOT NULL CONSTRAINT fk_report_export_request_actor REFERENCES iam.principal (id) ON DELETE RESTRICT,
  CONSTRAINT ck_report_export_request_taken CHECK ((status = 'RUNNING') = (taken_at IS NOT NULL))
);
COMMENT ON TABLE rpt.report_export_request IS 'class=WORK';
CREATE INDEX ix_report_export_request_actor ON rpt.report_export_request (requested_by, id);
CREATE INDEX ix_report_export_request_queue ON rpt.report_export_request (status, requested_at);

REVOKE ALL ON rpt.report_definition, rpt.report_run, rpt.report_export_request FROM PUBLIC;
GRANT SELECT ON rpt.report_definition TO hk_app, hk_worker, hk_report;
GRANT SELECT, INSERT ON rpt.report_run TO hk_app, hk_worker;
GRANT SELECT ON rpt.report_run TO hk_report;
GRANT SELECT, INSERT, UPDATE, DELETE ON rpt.report_export_request TO hk_app, hk_worker;

-- migrate:down
DROP TABLE rpt.report_export_request;
DROP TABLE rpt.report_run;
DROP TABLE rpt.report_definition;
