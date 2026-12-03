-- 0421_ntf_message_body_retention
-- B13 continued 6 (FR-AUD-010, ADR-0122; DATA_CLASSIFICATION DC-29 and limit L-3; approved by the parent session on
-- 2026-12-03): a message's rendered body may be removed when its retention period ends. DC-29 keeps a body 12 months
-- and the message record 24, and L-3 says a DOCUMENT column a retention job overwrites is listed in the table's
-- allowed-change trigger. ntf.message_guard is replaced with one change: rendered_body may go from a value to NULL, in
-- any status (a DELIVERED or SUPPRESSED message is otherwise final), and never from NULL to a value or from one value
-- to another. Every other rule, column and error code is exactly as migration 0338 left it. The period itself is
-- judged by NTF's retention target on the application clock (ADR-0067); nothing here reads a clock. The retention job
-- is the only code that clears a body, and each run counts what it cleared in aud.retention_run.
-- Data category: DC-29 (the body), cleared; nothing is added.
-- Rollback: tested. The down step restores 0338's function exactly; a body already removed stays removed (the old
-- function judges only updates, and NULL is a value it accepts on a row that keeps it).

-- migrate:up
CREATE OR REPLACE FUNCTION ntf.message_guard() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
DECLARE
  fixed text[] := ARRAY['id', 'idempotency_key', 'source_event_ref', 'source_event_type', 'branch_id', 'sales_order_id', 'template_id', 'channel',
                        'category', 'recipient_kind', 'customer_id', 'principal_id', 'rendered_subject', 'link_path', 'created_at', 'created_by'];
  k text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('QUEUED', 'DEFERRED_QUIET_HOURS', 'SUPPRESSED') OR NEW.attempts <> 0 THEN
      RAISE EXCEPTION 'ntf.message %: a message is written QUEUED, DEFERRED_QUIET_HOURS or SUPPRESSED, never tried', NEW.id USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
    END IF;
    IF NEW.status = 'DEFERRED_QUIET_HOURS' AND NEW.send_after IS NULL THEN
      RAISE EXCEPTION 'ntf.message %: a deferred message says when it may go', NEW.id USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
    END IF;
    RETURN NEW;
  END IF;
  FOREACH k IN ARRAY fixed LOOP
    IF to_jsonb(NEW) -> k IS DISTINCT FROM to_jsonb(OLD) -> k THEN
      RAISE EXCEPTION 'ntf.message %: % never changes', OLD.id, k USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
    END IF;
  END LOOP;
  -- The body only ever goes away (DC-29, L-3): from a value to NULL, never back, never to another value.
  IF NEW.rendered_body IS DISTINCT FROM OLD.rendered_body AND NOT (OLD.rendered_body IS NOT NULL AND NEW.rendered_body IS NULL) THEN
    RAISE EXCEPTION 'ntf.message %: rendered_body never changes', OLD.id USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
  END IF;
  IF NEW.attempts < OLD.attempts THEN
    RAISE EXCEPTION 'ntf.message %: attempts never fall', OLD.id USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
  END IF;
  IF OLD.status IN ('DELIVERED', 'SUPPRESSED')
     AND to_jsonb(NEW) - 'version' - 'updated_at' - 'updated_by' - 'rendered_body' IS DISTINCT FROM to_jsonb(OLD) - 'version' - 'updated_at' - 'updated_by' - 'rendered_body' THEN
    RAISE EXCEPTION 'ntf.message % is % and final', OLD.id, OLD.status USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
       (OLD.status IN ('QUEUED', 'DEFERRED_QUIET_HOURS') AND NEW.status IN ('QUEUED', 'DEFERRED_QUIET_HOURS', 'SENT', 'FAILED', 'SUPPRESSED'))
    OR (OLD.status = 'SENT' AND NEW.status IN ('DELIVERED', 'FAILED'))
    OR (OLD.status = 'FAILED' AND NEW.status = 'QUEUED')) THEN
    RAISE EXCEPTION 'ntf.message %: % cannot move to %', OLD.id, OLD.status, NEW.status USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
  END IF;
  IF NEW.status = 'DEFERRED_QUIET_HOURS' AND NEW.send_after IS NULL THEN
    RAISE EXCEPTION 'ntf.message %: a deferred message says when it may go', OLD.id USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
  END IF;
  RETURN NEW;
END
$$;

-- migrate:down
CREATE OR REPLACE FUNCTION ntf.message_guard() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
DECLARE
  fixed text[] := ARRAY['id', 'idempotency_key', 'source_event_ref', 'source_event_type', 'branch_id', 'sales_order_id', 'template_id', 'channel',
                        'category', 'recipient_kind', 'customer_id', 'principal_id', 'rendered_body', 'rendered_subject', 'link_path', 'created_at', 'created_by'];
  k text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('QUEUED', 'DEFERRED_QUIET_HOURS', 'SUPPRESSED') OR NEW.attempts <> 0 THEN
      RAISE EXCEPTION 'ntf.message %: a message is written QUEUED, DEFERRED_QUIET_HOURS or SUPPRESSED, never tried', NEW.id USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
    END IF;
    IF NEW.status = 'DEFERRED_QUIET_HOURS' AND NEW.send_after IS NULL THEN
      RAISE EXCEPTION 'ntf.message %: a deferred message says when it may go', NEW.id USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
    END IF;
    RETURN NEW;
  END IF;
  FOREACH k IN ARRAY fixed LOOP
    IF to_jsonb(NEW) -> k IS DISTINCT FROM to_jsonb(OLD) -> k THEN
      RAISE EXCEPTION 'ntf.message %: % never changes', OLD.id, k USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
    END IF;
  END LOOP;
  IF NEW.attempts < OLD.attempts THEN
    RAISE EXCEPTION 'ntf.message %: attempts never fall', OLD.id USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
  END IF;
  IF OLD.status IN ('DELIVERED', 'SUPPRESSED') AND to_jsonb(NEW) - 'version' - 'updated_at' - 'updated_by' IS DISTINCT FROM to_jsonb(OLD) - 'version' - 'updated_at' - 'updated_by' THEN
    RAISE EXCEPTION 'ntf.message % is % and final', OLD.id, OLD.status USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
       (OLD.status IN ('QUEUED', 'DEFERRED_QUIET_HOURS') AND NEW.status IN ('QUEUED', 'DEFERRED_QUIET_HOURS', 'SENT', 'FAILED', 'SUPPRESSED'))
    OR (OLD.status = 'SENT' AND NEW.status IN ('DELIVERED', 'FAILED'))
    OR (OLD.status = 'FAILED' AND NEW.status = 'QUEUED')) THEN
    RAISE EXCEPTION 'ntf.message %: % cannot move to %', OLD.id, OLD.status, NEW.status USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
  END IF;
  IF NEW.status = 'DEFERRED_QUIET_HOURS' AND NEW.send_after IS NULL THEN
    RAISE EXCEPTION 'ntf.message %: a deferred message says when it may go', OLD.id USING ERRCODE = 'HK004', CONSTRAINT = 'ck_message_transition';
  END IF;
  RETURN NEW;
END
$$;
