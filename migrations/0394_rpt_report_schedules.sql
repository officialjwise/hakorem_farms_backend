-- 0394_rpt_report_schedules
-- B12 continued 9 (FR-RPT-006, ADR-0108, A-419, A-420): reports delivered on a schedule.
--   rpt.report_schedule             MASTER: a report, its branch, its relative date, a cron in Africa/Accra (minute,
--                                   hour, and a day of the month or of the week), the file's format, its recipients,
--                                   and the instant from which its occurrences count (set again when its cron
--                                   changes or it is resumed, so a change never fires one already past)
--   rpt.report_schedule_occurrence  LEDGER: each occurrence run, once: the exports it asked for (one per recipient
--                                   who held the report's permissions then) and the recipients it skipped
--   rpt.report_export_request       gains schedule_id: an export a schedule asked for on a recipient's behalf
--   rpt.report_run                  its schedule_id now names the schedule (fk)
-- Rules held here:
--   * an occurrence is written once per schedule and instant (the primary key): a scheduler firing twice collides;
--   * a schedule has 1 to 20 recipients, none twice (ck_report_schedule_recipients), a cron of five fields;
--   * occurrences are insert-only (platform.reject_change); a schedule is never deleted, only paused.
-- Data category: CONFIDENTIAL (DC-09): ids and parameters; no report row.
-- Rollback: tested (`pnpm db:rollback`) before the first occurrence; afterwards forward fix only (occurrences are the
-- record of what was sent).

-- migrate:up
-- Whether a list of ids names none twice (a check cannot hold a subquery; this function can).
CREATE FUNCTION rpt.ids_distinct(p_ids uuid[]) RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
  SET search_path = pg_catalog
AS $$
  SELECT count(DISTINCT x) = count(*) FROM unnest(p_ids) AS x
$$;

CREATE TABLE rpt.report_schedule (
  id                       uuid PRIMARY KEY,
  report_code              text NOT NULL CONSTRAINT fk_report_schedule_definition REFERENCES rpt.report_definition (code) ON DELETE RESTRICT,
  branch_id                uuid NULL CONSTRAINT fk_report_schedule_branch REFERENCES mdm.branch (id) ON DELETE RESTRICT,
  parameters               jsonb NOT NULL CONSTRAINT ck_report_schedule_parameters CHECK (jsonb_typeof(parameters) = 'object'),
  cron                     text NOT NULL CONSTRAINT ck_report_schedule_cron CHECK (cron ~ '^\S+ \S+ \S+ \S+ \S+$'),
  format                   text NOT NULL CONSTRAINT ck_report_schedule_format CHECK (format IN ('PDF', 'XLSX')),
  recipient_principal_ids  uuid[] NOT NULL,
  is_active                boolean NOT NULL DEFAULT true,
  effective_from           timestamptz NOT NULL,
  version                  integer NOT NULL DEFAULT 1,
  created_at               timestamptz NOT NULL,
  created_by               uuid NOT NULL CONSTRAINT fk_report_schedule_created_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  updated_at               timestamptz NOT NULL,
  updated_by               uuid NOT NULL CONSTRAINT fk_report_schedule_updated_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  deleted_at               timestamptz NULL,
  deleted_by               uuid NULL CONSTRAINT fk_report_schedule_deleted_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  delete_reason            text NULL,
  CONSTRAINT ck_report_schedule_recipients CHECK (
    cardinality(recipient_principal_ids) BETWEEN 1 AND 20
    AND array_position(recipient_principal_ids, NULL) IS NULL
    AND rpt.ids_distinct(recipient_principal_ids)),
  CONSTRAINT ck_report_schedule_soft_delete CHECK ((deleted_at IS NULL) = (deleted_by IS NULL) AND (deleted_at IS NULL) = (delete_reason IS NULL))
);
COMMENT ON TABLE rpt.report_schedule IS 'class=MASTER';
CREATE INDEX ix_report_schedule_active ON rpt.report_schedule (is_active) WHERE deleted_at IS NULL;

CREATE TABLE rpt.report_schedule_occurrence (
  schedule_id           uuid NOT NULL CONSTRAINT fk_report_schedule_occurrence_schedule REFERENCES rpt.report_schedule (id) ON DELETE RESTRICT,
  occurrence_at         timestamptz NOT NULL,
  export_request_ids    uuid[] NOT NULL,
  skipped_principal_ids uuid[] NOT NULL,
  recorded_at           timestamptz NOT NULL DEFAULT platform.app_now(),
  actor_id              uuid NOT NULL CONSTRAINT fk_report_schedule_occurrence_actor REFERENCES iam.principal (id) ON DELETE RESTRICT,
  CONSTRAINT pk_report_schedule_occurrence PRIMARY KEY (schedule_id, occurrence_at)
);
COMMENT ON TABLE rpt.report_schedule_occurrence IS 'class=LEDGER';
CREATE TRIGGER trg_report_schedule_occurrence_immutable BEFORE UPDATE OR DELETE ON rpt.report_schedule_occurrence
  FOR EACH ROW EXECUTE FUNCTION platform.reject_change();
CREATE TRIGGER trg_report_schedule_occurrence_no_truncate BEFORE TRUNCATE ON rpt.report_schedule_occurrence
  FOR EACH STATEMENT EXECUTE FUNCTION platform.reject_change();

ALTER TABLE rpt.report_export_request ADD COLUMN schedule_id uuid NULL CONSTRAINT fk_report_export_request_schedule REFERENCES rpt.report_schedule (id) ON DELETE RESTRICT;
ALTER TABLE rpt.report_run ADD CONSTRAINT fk_report_run_schedule FOREIGN KEY (schedule_id) REFERENCES rpt.report_schedule (id) ON DELETE RESTRICT;

REVOKE ALL ON rpt.report_schedule, rpt.report_schedule_occurrence FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON rpt.report_schedule TO hk_app, hk_worker;
GRANT SELECT, INSERT ON rpt.report_schedule_occurrence TO hk_app, hk_worker;
GRANT SELECT ON rpt.report_schedule, rpt.report_schedule_occurrence TO hk_report;
GRANT EXECUTE ON FUNCTION rpt.ids_distinct(uuid[]) TO hk_app, hk_worker;

-- migrate:down
ALTER TABLE rpt.report_run DROP CONSTRAINT fk_report_run_schedule;
ALTER TABLE rpt.report_export_request DROP COLUMN schedule_id;
DROP TABLE rpt.report_schedule_occurrence;
DROP TABLE rpt.report_schedule;
DROP FUNCTION rpt.ids_distinct(uuid[]);
