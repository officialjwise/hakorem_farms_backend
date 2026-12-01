-- 0407_api_integrations
-- B12 continued 13 (FR-API-007, ADR-0112): the integrations module's schema and its first table.
--   api.integration  MASTER: a third-party system allowed to call the API. Its identity is its own API_KEY principal in
--                    IAM (one principal per integration, never shared); its scope is that principal's role grants and
--                    its keys are IAM's iam.api_credential rows (FR-API-007). A suspended integration's principal is
--                    disabled, so every one of its keys and grants stops at once.
-- Rules held here: one integration per principal (uq_integration_principal); a live name is unique, case and spaces
-- aside (uq_integration_name); the status is ACTIVE or SUSPENDED; the principal never changes (trg_integration_guard).
-- Webhook endpoints, deliveries and accounting exports arrive with their phases (B12 continued 14).
-- Data category: CONFIDENTIAL (owner_contact may name a person at the integrating business; never audited or logged).
-- Rollback: tested (`pnpm db:rollback`) before the first integration is registered; afterwards forward fix only.

-- migrate:up
CREATE SCHEMA api AUTHORIZATION hk_owner;
REVOKE ALL ON SCHEMA api FROM PUBLIC;
GRANT USAGE ON SCHEMA api TO hk_app, hk_worker;

CREATE TABLE api.integration (
  id            uuid PRIMARY KEY,
  name          text NOT NULL CONSTRAINT ck_integration_name CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  principal_id  uuid NOT NULL CONSTRAINT fk_integration_principal REFERENCES iam.principal (id) ON DELETE RESTRICT,
  owner_contact text NOT NULL CONSTRAINT ck_integration_owner_contact CHECK (length(btrim(owner_contact)) BETWEEN 1 AND 200),
  purpose       text NOT NULL CONSTRAINT ck_integration_purpose CHECK (length(btrim(purpose)) BETWEEN 1 AND 500),
  status        text NOT NULL CONSTRAINT ck_integration_status CHECK (status IN ('ACTIVE', 'SUSPENDED')),
  version       integer NOT NULL DEFAULT 1,
  created_at    timestamptz NOT NULL,
  created_by    uuid NOT NULL CONSTRAINT fk_integration_created_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  updated_at    timestamptz NOT NULL,
  updated_by    uuid NOT NULL CONSTRAINT fk_integration_updated_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  deleted_at    timestamptz NULL,
  deleted_by    uuid NULL CONSTRAINT fk_integration_deleted_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  delete_reason text NULL,
  CONSTRAINT ck_integration_soft_delete CHECK ((deleted_at IS NULL) = (deleted_by IS NULL) AND (deleted_at IS NULL) = (delete_reason IS NULL)),
  CONSTRAINT ck_integration_not_self CHECK (created_by <> principal_id)
);
COMMENT ON TABLE api.integration IS 'class=MASTER';
CREATE UNIQUE INDEX uq_integration_principal ON api.integration (principal_id);
CREATE UNIQUE INDEX uq_integration_name ON api.integration (lower(btrim(name))) WHERE deleted_at IS NULL;
CREATE INDEX ix_integration_list ON api.integration (lower(btrim(name)), id) WHERE deleted_at IS NULL;
CREATE TRIGGER trg_integration_version BEFORE UPDATE ON api.integration
  FOR EACH ROW EXECUTE FUNCTION platform.touch_version();

CREATE FUNCTION api.integration_guard() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.principal_id IS DISTINCT FROM OLD.principal_id OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'api.integration %: its principal and creation never change', OLD.id
      USING ERRCODE = 'HK004', CONSTRAINT = 'ck_integration_frozen';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_integration_guard BEFORE UPDATE ON api.integration
  FOR EACH ROW EXECUTE FUNCTION api.integration_guard();

REVOKE ALL ON ALL TABLES IN SCHEMA api FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON api.integration TO hk_app, hk_worker;

-- migrate:down
DROP TABLE api.integration;
DROP FUNCTION api.integration_guard();
DROP SCHEMA api;
