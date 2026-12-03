-- 0422_iam_session_network_retention
-- B13 continued 6 (FR-AUD-010, ADR-0122; DATA_CLASSIFICATION DC-27 and limit L-3; approved by the parent session on
-- 2026-12-03): a session's network details may be removed when its retention period ends. DC-27 anonymises a
-- session's network columns 12 months after it expires, and most sessions by then are revoked, which
-- iam.session_stays_revoked froze whole. The function is replaced with one change: on a revoked session, user_agent,
-- ip_created and device_label may each go from a value to NULL, and nothing else may change (no other column, and
-- none of the three from NULL to a value or to another value). A session not yet revoked is unchanged by this. The
-- period is judged by IAM's retention target on the application clock (ADR-0067); nothing here reads a clock. The
-- retention job is the only code that clears these, and each run counts what it cleared in aud.retention_run.
-- Data category: DC-27, cleared; nothing is added.
-- Rollback: tested. The down step restores 0002's function exactly; details already removed stay removed.

-- migrate:up
CREATE OR REPLACE FUNCTION iam.session_stays_revoked() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  IF OLD.revoked_at IS NOT NULL THEN
    -- Only the three network details may go, and only to NULL (DC-27, L-3).
    IF to_jsonb(NEW) - 'user_agent' - 'ip_created' - 'device_label' IS DISTINCT FROM to_jsonb(OLD) - 'user_agent' - 'ip_created' - 'device_label'
       OR (NEW.user_agent IS NOT NULL AND NEW.user_agent IS DISTINCT FROM OLD.user_agent)
       OR (NEW.ip_created IS NOT NULL AND NEW.ip_created IS DISTINCT FROM OLD.ip_created)
       OR (NEW.device_label IS NOT NULL AND NEW.device_label IS DISTINCT FROM OLD.device_label) THEN
      RAISE EXCEPTION 'iam.session %: a revoked session cannot change', OLD.id USING ERRCODE = 'HK003';
    END IF;
  END IF;
  RETURN NEW;
END
$$;

-- migrate:down
CREATE OR REPLACE FUNCTION iam.session_stays_revoked() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  IF OLD.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'iam.session %: a revoked session cannot change', OLD.id USING ERRCODE = 'HK003';
  END IF;
  RETURN NEW;
END
$$;
