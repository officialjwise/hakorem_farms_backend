# Table dictionary: `api`

Owner: API module. Integrations, outbound webhooks and accounting export. API keys themselves are `iam.api_credential`; the versioned REST contract is `contract/openapi.yaml`. Conventions are in `docs/DATA_MODEL.md`.

---

### `api.integration` · MASTER

A third-party system allowed to call the API or receive webhooks.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `name` | `text` | NOT NULL, UNIQUE among live rows | |
| `principal_id` | `uuid` | NOT NULL, UNIQUE, FK `iam.principal` | Its identity; scopes are role grants on this principal |
| `owner_contact` | `text` | NOT NULL | Who to call about it |
| `purpose` | `text` | NOT NULL | |
| `status` | `text` | NOT NULL, CHECK in (`ACTIVE`, `SUSPENDED`) | |

Standard columns: `MASTER`. Built in B12 continued 13 (migration 0407, ADR-0112): the principal never changes (`api.integration_guard`); a suspended integration's principal is `DISABLED`, which stops every key and grant it has. Its scope is its principal's role grants at whole branches (A-432), set only through IAM's `ApiCredentials`.

### `api.webhook_endpoint` · MASTER

A URL an integration receives events at.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `integration_id` | `uuid` | NOT NULL, FK `api.integration` | |
| `url` | `text` | NOT NULL, CHECK starts with `https://` | Private and loopback addresses are refused at save and at send |
| `secret_enc` | `bytea` | NOT NULL | Signing secret, sealed with a data key of its own (ADR-0022) |
| `secret_data_key` | `bytea` | NOT NULL | The data key, wrapped by the active key-encryption key |
| `secret_kek_version` | `integer` | NOT NULL, >= 1 | Which key-encryption key wrapped it |
| `event_types` | `text[]` | NOT NULL | Subscribed events |
| `status` | `text` | NOT NULL, CHECK in (`ACTIVE`, `PAUSED`, `DISABLED_FAILING`) | Disabled automatically after sustained failure |
| `failing_since` | `timestamptz` | NULL; set exactly when `DISABLED_FAILING` | When the sender disabled it |

Standard columns: `MASTER`. Built in B12 continued 14 (migration 0410, ADR-0113): the URL is at most 2,048 characters; one to twenty event types; the integration, the sealed secret and the creation never change (`api.webhook_endpoint_guard`): a new secret is a new endpoint. `lastDeliveryAt` in the contract is read from the deliveries, so a delivery never moves the endpoint's version.

### `api.webhook_delivery` · WORK

One delivery of one event to one endpoint. `DEAD` rows are the dead letter queue.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | Sent as the delivery id header, so the receiver can deduplicate |
| `endpoint_id` | `uuid` | NOT NULL, FK `api.webhook_endpoint` | |
| `outbox_message_ref` | `uuid` | NOT NULL | The event |
| `event_type` | `text` | NOT NULL | |
| `body` | `jsonb` | NOT NULL, an object | The receiver's body: the envelope and the catalogue's fields of the payload (A-438) |
| `payload_hash` | `bytea` | NOT NULL, 32 bytes | SHA-256 of the body as queued |
| `status` | `text` | NOT NULL, CHECK in (`PENDING`, `DELIVERED`, `FAILED`, `DEAD`) | |
| `attempts` | `integer` | NOT NULL DEFAULT 0 | |
| `next_attempt_at` | `timestamptz` | NULL | Exponential backoff |
| `last_response_status` | `integer` | NULL | |
| `last_error` | `text` | NULL | |
| `delivered_at` | `timestamptz` | NULL | |
| `claim_token` | `uuid` | NULL | The sender's pass holding it |
| `claimed_until` | `timestamptz` | NULL; set with the token | The claim's lease |
| `created_at` | `timestamptz` | NOT NULL | |

- UNIQUE (`endpoint_id`, `outbox_message_ref`) (`uq_webhook_delivery_event`): one delivery per event and endpoint.
- A `DELIVERED` row has `delivered_at` and no other does; a row not `DELIVERED` or `DEAD` has `next_attempt_at`; attempts are never negative; `last_response_status` is 100 to 599.
- Built in B12 continued 14 (migration 0410, ADR-0113). `outbox_message_ref` is the event's id (a fresh id for a test event).

### `api.accounting_export` · LEDGER

An export of journals to an external accounting package, through the accounting export port. Built in B12 continued 15 (migration 0414, ADR-0114, A-442 to A-444): one locked or closed period's journal lines, read through FIN's door from FIN's published views, written by the adapter the request names, stored and hashed. Insert-only.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `branch_id` | `uuid` | NULL, FK `mdm.branch` | The one branch exported; null for every branch |
| `branch_ids` | `uuid[]` | NOT NULL, no null element; `ARRAY[branch_id]` when `branch_id` is set | The branches the file's lines name: a reader lists the export only if they hold every one (A-443) |
| `period_ref` | `uuid` | NOT NULL, FK `fin.accounting_period` | The accounting period |
| `period_version` | `integer` | NOT NULL, CHECK `>= 1` | The period's version when exported: a LOCKED or CLOSED period's lines are fixed at it |
| `format` | `text` | NOT NULL, CHECK in (`CSV_GENERIC_JOURNAL`) | The adapter used |
| `entries_count` | `integer` | NOT NULL, CHECK `>= 0` | Audited row count: one row per journal line |
| `debit_total_pesewas` | `pesewas` | NOT NULL | The file's debits, which equalled the trial balance's for the period and scope |
| `credit_total_pesewas` | `pesewas` | NOT NULL | The file's credits, likewise |
| `file_id` | `uuid` | NOT NULL, FK `platform.stored_file` | |
| `content_hash` | `bytea` | NOT NULL, CHECK 32 bytes | SHA-256 of the file |

Standard columns: `LEDGER` (`recorded_at` from the application's clock, `actor_id`).

- UNIQUE NULLS NOT DISTINCT (`period_ref`, `branch_id`, `format`, `period_version`) (`uq_accounting_export_version`): the same request made twice answers the same export.
- CHECK `ck_accounting_export_balanced`: a farm-wide export's debits equal its credits (one branch's need not: a line's branch is a dimension). CHECK `ck_accounting_export_empty`: nil totals exactly when there are no rows.
- Granted SELECT, INSERT to `hk_app` only; `platform.reject_change()` refuses UPDATE, DELETE and TRUNCATE.
