-- 0410_api_webhooks
-- B12 continued 14 (FR-API-008 to FR-API-010, ADR-0113): integrations' outbound webhooks.
--   api.webhook_endpoint  MASTER: a URL an integration receives events at, the event types it is subscribed to, and
--                         its signing secret sealed with a data key of its own (secret_enc, secret_data_key,
--                         secret_kek_version, ADR-0022). The secret never changes: a new secret is a new endpoint.
--   api.webhook_delivery  WORK: one delivery of one event to one endpoint, with the receiver's body as it is signed and
--                         sent (the catalogue's fields only, A-438); DEAD rows are the dead letter queue. A pass of the
--                         sender claims a row with a token and a lease (claim_token, claimed_until).
-- Rules held here: the URL is https:// and at most 2,048 characters (the address check is the application's, at save
-- and at send: a database cannot resolve a name); one to twenty event types; a disabled endpoint names since when and
-- no other does; an endpoint's integration, secret and creation never change (trg_webhook_endpoint_guard); one delivery
-- per event and endpoint (uq_webhook_delivery_event); a delivered row has its time and no other does; attempts never
-- negative; the hash of what is signed is 32 bytes.
-- Data category: RESTRICTED for the secret (DC-44; never logged, audited or published); CONFIDENTIAL for the URL (a
-- receiver may put a token in it; never logged or audited, only its host) and the body; the rest INTERNAL.
-- Rollback: tested (`pnpm db:rollback`) before the first endpoint is saved; afterwards forward fix only (a saved
-- endpoint's secret would be lost with it, and its receiver would refuse every later delivery).

-- migrate:up
CREATE TABLE api.webhook_endpoint (
  id                 uuid PRIMARY KEY,
  integration_id     uuid NOT NULL CONSTRAINT fk_webhook_endpoint_integration REFERENCES api.integration (id) ON DELETE RESTRICT,
  url                text NOT NULL CONSTRAINT ck_webhook_endpoint_https CHECK (url LIKE 'https://%' AND length(url) <= 2048),
  secret_enc         bytea NOT NULL,
  secret_data_key    bytea NOT NULL,
  secret_kek_version integer NOT NULL CONSTRAINT ck_webhook_endpoint_kek_version CHECK (secret_kek_version >= 1),
  event_types        text[] NOT NULL CONSTRAINT ck_webhook_endpoint_event_types CHECK (cardinality(event_types) BETWEEN 1 AND 20 AND array_position(event_types, NULL) IS NULL),
  status             text NOT NULL CONSTRAINT ck_webhook_endpoint_status CHECK (status IN ('ACTIVE', 'PAUSED', 'DISABLED_FAILING')),
  failing_since      timestamptz NULL,
  version            integer NOT NULL DEFAULT 1,
  created_at         timestamptz NOT NULL,
  created_by         uuid NOT NULL CONSTRAINT fk_webhook_endpoint_created_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  updated_at         timestamptz NOT NULL,
  updated_by         uuid NOT NULL CONSTRAINT fk_webhook_endpoint_updated_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  deleted_at         timestamptz NULL,
  deleted_by         uuid NULL CONSTRAINT fk_webhook_endpoint_deleted_by REFERENCES iam.principal (id) ON DELETE RESTRICT,
  delete_reason      text NULL,
  CONSTRAINT ck_webhook_endpoint_soft_delete CHECK ((deleted_at IS NULL) = (deleted_by IS NULL) AND (deleted_at IS NULL) = (delete_reason IS NULL)),
  CONSTRAINT ck_webhook_endpoint_failing CHECK ((status = 'DISABLED_FAILING') = (failing_since IS NOT NULL))
);
COMMENT ON TABLE api.webhook_endpoint IS 'class=MASTER';
CREATE INDEX ix_webhook_endpoint_integration ON api.webhook_endpoint (integration_id, id) WHERE deleted_at IS NULL;
CREATE INDEX ix_webhook_endpoint_event_types ON api.webhook_endpoint USING gin (event_types) WHERE deleted_at IS NULL;
CREATE TRIGGER trg_webhook_endpoint_version BEFORE UPDATE ON api.webhook_endpoint
  FOR EACH ROW EXECUTE FUNCTION platform.touch_version();

CREATE FUNCTION api.webhook_endpoint_guard() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.integration_id IS DISTINCT FROM OLD.integration_id OR NEW.secret_enc IS DISTINCT FROM OLD.secret_enc
     OR NEW.secret_data_key IS DISTINCT FROM OLD.secret_data_key OR NEW.secret_kek_version IS DISTINCT FROM OLD.secret_kek_version
     OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'api.webhook_endpoint %: its integration, its signing secret and its creation never change', OLD.id
      USING ERRCODE = 'HK004', CONSTRAINT = 'ck_webhook_endpoint_frozen';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_webhook_endpoint_guard BEFORE UPDATE ON api.webhook_endpoint
  FOR EACH ROW EXECUTE FUNCTION api.webhook_endpoint_guard();

CREATE TABLE api.webhook_delivery (
  id                   uuid PRIMARY KEY,
  endpoint_id          uuid NOT NULL CONSTRAINT fk_webhook_delivery_endpoint REFERENCES api.webhook_endpoint (id) ON DELETE RESTRICT,
  outbox_message_ref   uuid NOT NULL,
  event_type           text NOT NULL CONSTRAINT ck_webhook_delivery_event_type CHECK (event_type ~ '^[a-z]{3,8}\.[A-Z][A-Za-z]+$'),
  body                 jsonb NOT NULL CONSTRAINT ck_webhook_delivery_body CHECK (jsonb_typeof(body) = 'object'),
  payload_hash         bytea NOT NULL CONSTRAINT ck_webhook_delivery_hash CHECK (octet_length(payload_hash) = 32),
  status               text NOT NULL CONSTRAINT ck_webhook_delivery_status CHECK (status IN ('PENDING', 'DELIVERED', 'FAILED', 'DEAD')),
  attempts             integer NOT NULL DEFAULT 0 CONSTRAINT ck_webhook_delivery_attempts CHECK (attempts >= 0),
  next_attempt_at      timestamptz NULL,
  last_response_status integer NULL CONSTRAINT ck_webhook_delivery_response CHECK (last_response_status IS NULL OR last_response_status BETWEEN 100 AND 599),
  last_error           text NULL CONSTRAINT ck_webhook_delivery_error CHECK (last_error IS NULL OR length(last_error) <= 500),
  delivered_at         timestamptz NULL,
  claim_token          uuid NULL,
  claimed_until        timestamptz NULL,
  created_at           timestamptz NOT NULL,
  CONSTRAINT uq_webhook_delivery_event UNIQUE (endpoint_id, outbox_message_ref),
  CONSTRAINT ck_webhook_delivery_delivered CHECK ((status = 'DELIVERED') = (delivered_at IS NOT NULL)),
  CONSTRAINT ck_webhook_delivery_due CHECK (status IN ('DELIVERED', 'DEAD') OR next_attempt_at IS NOT NULL),
  CONSTRAINT ck_webhook_delivery_claim CHECK ((claim_token IS NULL) = (claimed_until IS NULL))
);
COMMENT ON TABLE api.webhook_delivery IS 'class=WORK';
CREATE INDEX ix_webhook_delivery_due ON api.webhook_delivery (next_attempt_at, id) WHERE status IN ('PENDING', 'FAILED');
CREATE INDEX ix_webhook_delivery_endpoint ON api.webhook_delivery (endpoint_id, id);

REVOKE ALL ON api.webhook_endpoint, api.webhook_delivery FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON api.webhook_endpoint TO hk_app, hk_worker;
GRANT SELECT, INSERT, UPDATE, DELETE ON api.webhook_delivery TO hk_app, hk_worker;

-- migrate:down
DROP TABLE api.webhook_delivery;
DROP TABLE api.webhook_endpoint;
DROP FUNCTION api.webhook_endpoint_guard();
