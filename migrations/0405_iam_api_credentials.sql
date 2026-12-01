-- 0405_iam_api_credentials
-- B12 continued 13 (FR-API-007, ADR-0016, ADR-0112): integrations' API keys, and the four permissions that manage
-- integrations and their keys, as contract/openapi.yaml names them.
--   iam.api_credential  MASTER: one key of an integration's principal. The key is shown once; only its SHA-256 is kept
--                       (32 bytes). Its prefix identifies it in listings and finds it at authentication.
-- Rules held here:
--   * a key belongs to an API_KEY principal (iam.api_credential_guard);
--   * its prefix, hash, principal, rate limit, rotation link and creation never change; its expiry and its end only
--     ever come sooner: a revoked key is never revived, and a rotation's grace is never extended (the guard);
--   * the prefix is unique and of the farm's form; the hash is 32 bytes; the rate limit is 1 to 600 a minute
--     (the console's own per-person limit);
--   * a key rotated names the key that replaced it, once, and is ended by the rotation (ck_api_credential_rotated).
-- No row is deleted (MASTER: no DELETE grant). The two manage permissions need a fresh step-up for every use (A-433).
-- The permissions are granted to no role here; 0406 grants them.
-- Data category: RESTRICTED for key_hash (never logged, audited or published); the rest INTERNAL.
-- Rollback: tested (`pnpm db:rollback`) before the first key is issued; afterwards forward fix only (a key issued
-- would be lost, and its integration locked out).

-- migrate:up
CREATE TABLE iam.api_credential (
  id                    uuid PRIMARY KEY,
  principal_id          uuid NOT NULL CONSTRAINT fk_api_credential_principal REFERENCES iam.principal (id) ON DELETE RESTRICT,
  key_prefix            text NOT NULL CONSTRAINT ck_api_credential_prefix CHECK (key_prefix ~ '^hk_live_[A-Za-z0-9]{8}$'),
  key_hash              bytea NOT NULL CONSTRAINT ck_api_credential_hash CHECK (octet_length(key_hash) = 32),
  expires_at            timestamptz NULL,
  last_used_at          timestamptz NULL,
  rate_limit_per_minute integer NOT NULL CONSTRAINT ck_api_credential_rate_limit CHECK (rate_limit_per_minute BETWEEN 1 AND 600),
  revoked_at            timestamptz NULL,
  revoked_by            uuid NULL CONSTRAINT fk_api_credential_revoked_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  revoke_reason         text NULL CONSTRAINT ck_api_credential_revoke_reason CHECK (revoke_reason IS NULL OR length(btrim(revoke_reason)) BETWEEN 1 AND 500),
  replaced_by_id        uuid NULL CONSTRAINT fk_api_credential_replaced_by REFERENCES iam.api_credential (id) ON DELETE RESTRICT,
  version               integer NOT NULL DEFAULT 1,
  created_at            timestamptz NOT NULL,
  created_by            uuid NOT NULL CONSTRAINT fk_api_credential_created_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  updated_at            timestamptz NOT NULL,
  updated_by            uuid NOT NULL CONSTRAINT fk_api_credential_updated_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  deleted_at            timestamptz NULL,
  deleted_by            uuid NULL CONSTRAINT fk_api_credential_deleted_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  delete_reason         text NULL,
  CONSTRAINT ck_api_credential_soft_delete CHECK ((deleted_at IS NULL) = (deleted_by IS NULL) AND (deleted_at IS NULL) = (delete_reason IS NULL)),
  CONSTRAINT ck_api_credential_revoked CHECK ((revoked_at IS NULL) = (revoked_by IS NULL) AND (revoked_at IS NULL) = (revoke_reason IS NULL)),
  CONSTRAINT ck_api_credential_expiry CHECK (expires_at IS NULL OR expires_at > created_at),
  CONSTRAINT ck_api_credential_rotated CHECK (replaced_by_id IS NULL OR (replaced_by_id <> id AND revoked_at IS NOT NULL)),
  CONSTRAINT ck_api_credential_not_self CHECK (created_by <> principal_id)
);
COMMENT ON TABLE iam.api_credential IS 'class=MASTER';
CREATE UNIQUE INDEX uq_api_credential_prefix ON iam.api_credential (key_prefix);
CREATE UNIQUE INDEX uq_api_credential_replaced_by ON iam.api_credential (replaced_by_id) WHERE replaced_by_id IS NOT NULL;
CREATE INDEX ix_api_credential_principal ON iam.api_credential (principal_id, created_at DESC, id DESC);
CREATE TRIGGER trg_api_credential_version BEFORE UPDATE ON iam.api_credential
  FOR EACH ROW EXECUTE FUNCTION platform.touch_version();

CREATE FUNCTION iam.api_credential_guard() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
DECLARE
  principal_kind text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT p.kind INTO principal_kind FROM iam.principal p WHERE p.id = NEW.principal_id;
    IF principal_kind IS DISTINCT FROM 'API_KEY' THEN
      RAISE EXCEPTION 'iam.api_credential %: a key belongs to an API_KEY principal', NEW.id
        USING ERRCODE = 'HK004', CONSTRAINT = 'ck_api_credential_principal_kind';
    END IF;
    IF NEW.revoked_at IS NOT NULL OR NEW.replaced_by_id IS NOT NULL OR NEW.last_used_at IS NOT NULL THEN
      RAISE EXCEPTION 'iam.api_credential %: a key is issued live and unused', NEW.id
        USING ERRCODE = 'HK004', CONSTRAINT = 'ck_api_credential_frozen';
    END IF;
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - ARRAY['expires_at', 'last_used_at', 'revoked_at', 'revoked_by', 'revoke_reason', 'replaced_by_id', 'version', 'updated_at', 'updated_by'])
       IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['expires_at', 'last_used_at', 'revoked_at', 'revoked_by', 'revoke_reason', 'replaced_by_id', 'version', 'updated_at', 'updated_by'])
     OR (OLD.revoked_at IS NOT NULL AND (NEW.revoked_at IS NULL OR NEW.revoked_at > OLD.revoked_at))
     OR (OLD.expires_at IS NOT NULL AND (NEW.expires_at IS NULL OR NEW.expires_at > OLD.expires_at))
     OR (OLD.replaced_by_id IS NOT NULL AND NEW.replaced_by_id IS DISTINCT FROM OLD.replaced_by_id)
     OR (OLD.last_used_at IS NOT NULL AND (NEW.last_used_at IS NULL OR NEW.last_used_at < OLD.last_used_at)) THEN
    RAISE EXCEPTION 'iam.api_credential %: a key''s end and expiry only come sooner, its rotation is set once, and nothing else of it changes', OLD.id
      USING ERRCODE = 'HK004', CONSTRAINT = 'ck_api_credential_frozen';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_api_credential_guard BEFORE INSERT OR UPDATE ON iam.api_credential
  FOR EACH ROW EXECUTE FUNCTION iam.api_credential_guard();

REVOKE ALL ON iam.api_credential FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON iam.api_credential TO hk_app, hk_worker;

INSERT INTO iam.permission (code, module, description, requires_step_up) VALUES
  ('iam.api_credential.read', 'iam', 'List the API keys of integrations, masked, with when each was last used', false),
  ('iam.api_credential.manage', 'iam', 'Issue, rotate and revoke the API keys of integrations', true),
  ('api.integration.read', 'api', 'List and read the integrations allowed to call the API', false),
  ('api.integration.manage', 'api', 'Register, change, suspend and resume integrations and their scopes', true);

-- migrate:down
DELETE FROM iam.role_permission WHERE permission_code IN ('iam.api_credential.read', 'iam.api_credential.manage', 'api.integration.read', 'api.integration.manage');
DELETE FROM iam.permission WHERE code IN ('iam.api_credential.read', 'iam.api_credential.manage', 'api.integration.read', 'api.integration.manage');
DROP TABLE iam.api_credential;
DROP FUNCTION iam.api_credential_guard();
