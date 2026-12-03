# Table dictionary: `aud`

Owner: AUD module. Retention policy and data-subject requests. The audit trail tables (`platform.audit_event`, `platform.audit_chain`, `platform.audit_anchor`, `platform.subject_key`) are platform mechanisms and are documented in `docs/data-model/platform.md`; this module provides authorised viewing of them and audited administration of `platform.setting` and `platform.number_series` (ADR-0009). Conventions are in `docs/DATA_MODEL.md`.

---

### `aud.retention_policy` · MASTER

How long each category of data is kept and what happens afterwards.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `data_category` | `text` | NOT NULL, UNIQUE among live rows | For example `FINANCIAL_DOCUMENT`, `AUDIT_EVENT`, `CUSTOMER_PROFILE`, `CART`, `IDEMPOTENCY_KEY`, `NOTIFICATION_BODY`, `SESSION` |
| `classification` | `text` | NOT NULL, CHECK in (`PUBLIC`, `INTERNAL`, `CONFIDENTIAL`, `RESTRICTED`) | |
| `retain_months` | `integer` | NOT NULL, CHECK `> 0` | |
| `action_after` | `text` | NOT NULL, CHECK in (`PURGE`, `ANONYMISE`, `ARCHIVE_OFFLINE`, `KEEP`) | |
| `legal_basis` | `text` | NOT NULL | Why that period: statute, contract, operational need |
| `blocks_deletion_request` | `boolean` | NOT NULL | Whether a statutory duty overrides a deletion request for this category |

Standard columns: `MASTER`.

### `aud.retention_run` · LEDGER

Record of each run of a retention policy.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `retention_policy_id` | `uuid` | NOT NULL, FK `aud.retention_policy` | |
| `cutoff` | `timestamptz` | NOT NULL | Rows older than this were processed |
| `rows_affected` | `integer` | NOT NULL | |
| `action_taken` | `text` | NOT NULL | |

Standard columns: `LEDGER`.

### `aud.data_subject_request` · DOCUMENT

A customer's request to export or delete their data. Posted statuses: `COMPLETED`, `REJECTED`.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK, FK `platform.business_document` | |
| `request_no` | `text` | NULL, UNIQUE | |
| `kind` | `text` | NOT NULL, CHECK in (`EXPORT`, `DELETION`, `CORRECTION`) | |
| `subject_type` | `text` | NOT NULL, CHECK in (`CUSTOMER`, `SUPPLIER`, `INVESTOR`, `STAFF`) | |
| `subject_id` | `uuid` | NOT NULL | |
| `received_at` | `timestamptz` | NOT NULL | The statutory clock starts here |
| `received_via` | `text` | NOT NULL | Storefront account, email, in person |
| `note` | `text` | NULL, 1 to 1000 characters | What was asked, as received (B13 continued 5) |
| `identity_verified_by` | `uuid` | NULL, FK `iam.principal` | Who confirmed the requester is the subject |
| `identity_verified_at` | `timestamptz` | NULL, set with `identity_verified_by` | (B13 continued 5) |
| `identity_method` | `text` | NULL, CHECK in (`REGISTERED_PHONE_CODE`, `PHOTO_ID_IN_PERSON`, `REGISTERED_EMAIL_LINK`) | How identity was checked, never the evidence itself (B13 continued 5) |
| `identity_note` | `text` | NULL, 1 to 500 characters | (B13 continued 5) |
| `due_by` | `date` | NOT NULL | |
| `approval_request_id` | `uuid` | NULL, FK `iam.approval_request`; required to complete a `DELETION` | Maker-checker |
| `retained_categories` | `text[]` | NULL | What could not be deleted because of a statutory duty, told to the subject |
| `export_file_id` | `uuid` | NULL, FK `platform.stored_file` | For an export |
| `subject_key_destroyed_at` | `timestamptz` | NULL | When the per-subject key was destroyed (ADR-0022) |
| `completed_at` | `timestamptz` | NULL | |
| `completed_by` | `uuid` | NULL, FK `iam.principal` | Who completed it; for a deletion, the checker (B13 continued 5) |
| `rejection_reason` | `text` | NULL | |

Standard columns: `DOCUMENT` (`status` in `RECEIVED`, `VERIFYING`, `PENDING_APPROVAL`, `IN_PROGRESS`, `COMPLETED`, `REJECTED`).

**Built in B13 continued 5** (migrations 0416 and 0417, ADR-0121, A-474 to A-478). Document type `DATA_SUBJECT_REQUEST`, numbered `DSR-<year>-<branch>-<n>` at the home branch, frozen once `COMPLETED` or `REJECTED`. `retained_categories` is `NOT NULL DEFAULT '{}'`. Rules held by the database: `ck_data_request_released` (an export or a deletion is `COMPLETED` only after identity is recorded; an export names its file; a deletion names its approval and when the key was destroyed; only a deletion does), `ck_data_request_rejected`, `ck_data_request_verified` and `uq_data_request_open` (one open request of a kind per subject). On `aud.retention_policy`: `data_category` upper snake case, `retain_months` 1 to 1200, `ck_retention_policy_statutory` (a category that blocks a deletion request keeps at least 84 months and is only `ARCHIVE_OFFLINE` or `KEEP`) and `trg_retention_policy_guard` (category, classification and blocking never change; no policy is soft-deleted); eleven policies seeded (A-475). `aud.retention_run.action_taken` is `PURGE` or `ANONYMISE`. **Built in B13 continued 6 (ADR-0122, A-484):** no table changes; every `PURGE` or `ANONYMISE` policy now has a registered target, and a run with `rows_affected` above zero is also audited as `RETENTION_RUN`.
