# Table dictionary: `rpt`

Owner: RPT module. The reporting schema: fact tables fed by events, report definitions, schedules and the record of every run and export (ADR-0023). Nothing here is a figure of record. Conventions are in `docs/DATA_MODEL.md`.

Fact tables hold ids from other modules as plain `_ref` columns without foreign keys, apart from the three universal keys. They are projections: they can be dropped and rebuilt, and a foreign key would only obstruct that.

---

### `rpt.report_definition` · LOOKUP

The reports that exist and who may run and export them.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `code` | `text` | PK | For example `DAILY_SALES_BY_CHANNEL`, `STOCK_ON_HAND`, `AGEING`, `EXCEPTIONS_DAILY` |
| `name` | `text` | NOT NULL | |
| `category` | `text` | NOT NULL, CHECK in (`OWNER`, `OPERATIONAL`, `FINANCIAL`, `EXCEPTION`) | |
| `permission_code` | `text` | NOT NULL | Who may run it |
| `export_permission_code` | `text` | NOT NULL | Export is a separate permission |
| `parameters` | `jsonb` | NOT NULL | Parameter schema |
| `is_bulk` | `boolean` | NOT NULL DEFAULT `false` | Export needs step-up authentication |
| `formats` | `text[]` | NOT NULL DEFAULT `{SCREEN,PDF,XLSX}`, CHECK a subset | The formats it answers; the statement and exception exports `{PDF,XLSX}` (B12 continued 10, migration 0399, A-422) |

**B12 continued 11 (migration 0404, ADR-0110, A-424 to A-427):** four definitions: `EGG_SALES_BY_SHOP` (`FINANCIAL`, `rpt.report.read`), `EGG_CRATE_MARGIN` (`FINANCIAL`, `cst.margin.read`), `EGG_BREAKAGE` (`OPERATIONAL`, `rpt.report.operational`), each a period and an optional branch, and `EGG_STOCK_VALUATION` (`OPERATIONAL`, `rpt.report.operational`, as of today and an optional branch); each `SCREEN`, `PDF` and `XLSX`, none bulk by definition. No table changes.


### `rpt.report_schedule` · MASTER

Reports delivered on a schedule.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `report_code` | `text` | NOT NULL, FK `rpt.report_definition` | |
| `branch_id` | `uuid` | NULL, FK `mdm.branch` | |
| `parameters` | `jsonb` | NOT NULL | |
| `cron` | `text` | NOT NULL | Schedule in Africa/Accra |
| `format` | `text` | NOT NULL, CHECK in (`PDF`, `XLSX`) | |
| `recipient_principal_ids` | `uuid[]` | NOT NULL | Recipients must hold the report's permission when it runs |
| `is_active` | `boolean` | NOT NULL DEFAULT `true` | |

Standard columns: `MASTER`.

### `rpt.report_run` · LEDGER

Every run and export.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `report_code` | `text` | NOT NULL, FK `rpt.report_definition` | |
| `schedule_id` | `uuid` | NULL, FK `rpt.report_schedule` | |
| `branch_id` | `uuid` | NULL, FK `mdm.branch` | |
| `parameters` | `jsonb` | NOT NULL | |
| `format` | `text` | NOT NULL, CHECK in (`SCREEN`, `PDF`, `XLSX`) | |
| `row_count` | `integer` | NOT NULL | Audited with every export |
| `file_id` | `uuid` | NULL, FK `platform.stored_file` | |
| `duration_ms` | `integer` | NOT NULL | |
| `data_as_of` | `timestamptz` | NOT NULL | Projection time shown on the report |

Standard columns: `LEDGER`.

**As built in B12 continued 7 (migration 0381, ADR-0106, A-405 to A-409).**

- `rpt.report_definition` as above, the four codes answered (`SALES_SUMMARY`, `SALES_BY_CASHIER`, `PURCHASES` `FINANCIAL` with `rpt.report.read`; `CUSTOMER_LIST` `OPERATIONAL` with `rpt.report.operational`, `is_bulk`); `permission_code` and `export_permission_code` are checked by pattern, not by a foreign key into `iam` (a cross-schema key outside the allow-list). A code is added by migration when `runReport` answers it.
- `rpt.report_run` as above, finished runs only, with `status` (`READY`, `FAILED`), `failure_code` (`TIMED_OUT`, `EXPORT_FAILED`, `NO_LONGER_PERMITTED`, `BULK_NOT_CLEARED`; set exactly when FAILED), `is_bulk`, `requested_at` and the LEDGER columns (`recorded_at`, `actor_id`, who asked); `schedule_id` stays a plain uuid until schedules arrive (B12 continued 8). `ck_report_run_file`: a screen run has no file, a ready export has one, a failed one none. Insert-only (`platform.reject_change`). No report row is kept (A-407).
- New `rpt.report_export_request` · WORK: an export asked for and not yet made: `id` (the run's id to be), `report_code`, `branch_id`, `branch_ids` (the branches the asker read when asking: the export covers these only), `parameters`, `format` (`PDF`, `XLSX`), `counted_rows`, `is_bulk` (decided when asked), `status` (`QUEUED`, `RUNNING` with `taken_at`), `data_as_of`, `requested_at`, `requested_by`. The worker's `report-exports` job takes it (`FOR UPDATE SKIP LOCKED`; a RUNNING one older than 10 minutes again) and deletes it in the transaction that records the run. Not readable by `hk_report`.

**As built in B12 continued 8 (migration 0389, ADR-0107, A-411 to A-415).** Six `OPERATIONAL` rows join `rpt.report_definition` (`rpt.report.operational`): `STOCK_ON_HAND` and `AGEING_STOCK` (an optional `to`, today only, and `branchId`), `EXPIRING_LOTS` (`from` and `to`, a window of expiry dates), `MORTALITY_RATE`, `FEED_CONVERSION` and `DELIVERY_PERFORMANCE` (a period). No `rpt` table is added: they read, on the reporting connection, the views their modules publish additively for them, `inv.pub_stock_unit` (0386: a stock unit's product, tracking, pool branch, identifier, status, production and expiry dates, first movement), `del.pub_delivery` (0387: branch, driver, status, dispatched and delivered times, the slot's day and end; no customer or address) and `liv.pub_batch`, `liv.pub_animal`, `liv.pub_weighing`, `liv.pub_feed_allocation` (0388: no cost, owner or supplier), beside `inv.pub_stock_on_hand`, `inv.pub_stock_value`, `inv.pub_movement` and `mdm.pub_product`. The fact tables below (`stock_position_fact`, `livestock_fact`, `delivery_fact`, `sales_fact`), their projector and FR-RPT-010's drift comparison are B12 continued 9's (A-416).

**As built in B12 continued 9 (migrations 0391 and 0394, ADR-0108, A-417 to A-419).**

- `rpt.report_schedule` as above (MASTER), with `effective_from` (occurrences count from it: set when made, given a new cron or resumed), `version` and the MASTER columns; `ck_report_schedule_recipients`: 1 to 20, none twice (`rpt.ids_distinct`). `parameters` is `{ "relativeDate": "TODAY" | "YESTERDAY" }`; the cron is five fields, daily, weekly on a day or monthly on a day 1 to 28 (A-419). Never deleted, only paused.
- New `rpt.report_schedule_occurrence` · LEDGER: `schedule_id` and `occurrence_at` (the key: once per occurrence), `export_request_ids` (one per recipient permitted then), `skipped_principal_ids`, `recorded_at`, `actor_id`. Insert-only.
- `rpt.report_export_request` gains `schedule_id` (fk); `rpt.report_run.schedule_id` now names its schedule (fk).
- New `rpt.sale_fact` · PROJECTION (in place of the per-line `sales_fact` below, which stays unbuilt until a report reads it, A-417): `order_ref` (PK), `branch_id`, `channel`, `business_date`, `completed_at`, `gross_pesewas`, `refreshed_at`; one row per sale in `ord.pub_completed_sale`, written only by `rpt.refresh_sale_facts(order ids, dates)`.
- `rpt.stock_position_fact` as below, written only by `rpt.put_stock_close` with its new header `rpt.stock_close` · PROJECTION (`as_of_date` PK, `taken_at`, `ledger_mark`: the last movement recorded when the day was taken, `line_count`); `value_pesewas` is signed (`bigint`), a line below zero may carry one; `age_days` from production, else the first movement. A day is taken once (A-418).
- The application roles and `hk_report` read the facts; nobody writes them but their functions (`hk_report` may not call them).

### `rpt.projection_checkpoint` · WORK

Where each projector has read up to.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `projector` | `text` | PK | |
| `last_message_id` | `uuid` | NULL | Position in the outbox |
| `last_processed_at` | `timestamptz` | NULL | Lag, for the health endpoint |
| `rebuilt_at` | `timestamptz` | NULL | |

### `rpt.sales_fact` · PROJECTION

One row per billed line, with the payment and channel context the daily sales reports need.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `billing_line_ref` | `uuid` | PK | |
| `document_ref` | `uuid` | NOT NULL | |
| `document_kind` | `text` | NOT NULL | Credit notes carry `is_credit` |
| `is_credit` | `boolean` | NOT NULL | |
| `sale_date` | `date` | NOT NULL | Africa/Accra |
| `sale_hour` | `integer` | NOT NULL | Trading pattern |
| `branch_id` | `uuid` | NOT NULL, FK `mdm.branch` | |
| `channel` | `text` | NOT NULL | |
| `cashier_ref` | `uuid` | NULL | Sales by cashier |
| `shift_ref` | `uuid` | NULL | |
| `customer_ref` | `uuid` | NULL | |
| `product_ref` | `uuid` | NOT NULL | |
| `product_line` | `text` | NOT NULL | |
| `qty` | `numeric(14,3)` | NOT NULL | |
| `weight_kg` | `numeric(12,3)` | NULL | |
| `net_pesewas` | `pesewas` | NOT NULL | |
| `tax_pesewas` | `pesewas` | NOT NULL | |
| `gross_pesewas` | `pesewas` | NOT NULL | |
| `is_test_branch` | `boolean` | NOT NULL | Excluded from statutory reports |

- Indexes on (`sale_date`, `branch_id`), (`product_ref`, `sale_date`).

### `rpt.payment_fact` · PROJECTION

One row per payment, for sales by payment method.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `payment_ref` | `uuid` | PK | |
| `received_date` | `date` | NOT NULL | |
| `branch_id` | `uuid` | NOT NULL, FK `mdm.branch` | |
| `method_kind` | `text` | NOT NULL | Sales by payment method |
| `channel` | `text` | NULL | |
| `cashier_ref` | `uuid` | NULL | |
| `shift_ref` | `uuid` | NULL | |
| `status` | `text` | NOT NULL | |
| `amount_pesewas` | `pesewas` | NOT NULL | |
| `refunded_pesewas` | `pesewas` | NOT NULL DEFAULT 0 | |

### `rpt.stock_position_fact` · PROJECTION

Daily stock position for the dashboard, ageing stock and expiring lots.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `as_of_date` | `date` | NOT NULL | |
| `branch_id` | `uuid` | NOT NULL, FK `mdm.branch` | |
| `location_id` | `uuid` | NOT NULL, FK `mdm.location` | |
| `product_ref` | `uuid` | NOT NULL | |
| `stock_unit_ref` | `uuid` | NULL | |
| `on_hand_qty` | `numeric(14,3)` | NOT NULL | |
| `on_hand_weight_kg` | `numeric(12,3)` | NOT NULL | |
| `value_pesewas` | `pesewas` | NOT NULL | |
| `age_days` | `integer` | NULL | Since production or receipt |
| `days_to_expiry` | `integer` | NULL | |

- UNIQUE NULLS NOT DISTINCT (`as_of_date`, `location_id`, `product_ref`, `stock_unit_ref`).

### `rpt.receivable_fact` · PROJECTION

One row per open or settled invoice.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `document_ref` | `uuid` | PK | |
| `branch_id` | `uuid` | NOT NULL, FK `mdm.branch` | |
| `customer_ref` | `uuid` | NULL | |
| `issue_date` | `date` | NOT NULL | |
| `due_date` | `date` | NULL | |
| `gross_pesewas` | `pesewas` | NOT NULL | |
| `outstanding_pesewas` | `pesewas` | NOT NULL | Dashboard: outstanding receivables |

### `rpt.livestock_fact` · PROJECTION

Per pen and day: head count, mortality and feed, for mortality rate and feed conversion.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `fact_date` | `date` | NOT NULL | |
| `branch_id` | `uuid` | NOT NULL, FK `mdm.branch` | |
| `location_id` | `uuid` | NOT NULL, FK `mdm.location` | The pen |
| `species_ref` | `uuid` | NOT NULL | |
| `head_count` | `integer` | NOT NULL | |
| `deaths` | `integer` | NOT NULL DEFAULT 0 | |
| `culls` | `integer` | NOT NULL DEFAULT 0 | |
| `feed_qty` | `numeric(14,3)` | NOT NULL DEFAULT 0 | |
| `weight_gain_kg` | `numeric(12,3)` | NULL | Feed conversion is feed over gain |

- PK (`fact_date`, `location_id`, `species_ref`).

### `rpt.delivery_fact` · PROJECTION

One row per delivery, for delivery performance.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `delivery_ref` | `uuid` | PK | |
| `branch_id` | `uuid` | NOT NULL, FK `mdm.branch` | |
| `driver_ref` | `uuid` | NULL | |
| `zone_ref` | `uuid` | NOT NULL | |
| `scheduled_date` | `date` | NOT NULL | |
| `delivered_at` | `timestamptz` | NULL | |
| `on_time` | `boolean` | NULL | Within the slot |
| `attempts` | `integer` | NOT NULL | |
| `outcome` | `text` | NOT NULL | |
| `cod_due_pesewas` | `pesewas` | NOT NULL DEFAULT 0 | |
| `cod_collected_pesewas` | `pesewas` | NOT NULL DEFAULT 0 | Driver variance |

### `rpt.quote_fact` · PROJECTION

One row per quote, for the pipeline and win rate.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `quote_ref` | `uuid` | PK | |
| `branch_id` | `uuid` | NOT NULL, FK `mdm.branch` | |
| `salesperson_ref` | `uuid` | NOT NULL | |
| `product_line` | `text` | NULL | |
| `issued_on` | `date` | NULL | |
| `outcome` | `text` | NOT NULL | Issued, accepted, declined, expired, converted |
| `gross_pesewas` | `pesewas` | NOT NULL | |

### `rpt.exception_item` · PROJECTION (as built, B12 continued 3, migration 0370, ADR-0103)

The daily exception report: one row per thing a manager must look at. This is the detection side of the threat model's abuse cases. Raised by the projector `rpt.exception-items` from outbox events and by the sweep from records with no event. Written only by `rpt.put_exception_items`; the application roles and `hk_report` read it.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK, CHECK = `rpt.exception_item_id(source_key)` | Fixed by the source, so a rebuild gives each item the same id and its review still applies |
| `source_key` | `text` | NOT NULL, UNIQUE | The event id and the kind, or the record's own key (`break:`, `stock-exception:`, `audit:`, `job-run:`, `split:`, `accrual-blocked:`, `checkout-holding:`) |
| `event_ref` | `uuid` | NULL | The outbox message that raised it; null for a swept record |
| `exception_date` | `date` | NOT NULL | Africa/Accra day of `raised_at` |
| `branch_id` | `uuid` | NULL, FK `mdm.branch` | A company-wide item is kept at the head office branch |
| `kind` | `text` | NOT NULL, CHECK in the 66 kinds of `ExceptionKind` (2.48.0) | One kind per detection in the threat model |
| `source_kind` | `text` | NULL | The source's own finer kind (`TILL_PIN_LOCKED`, a break's kind, `UNWITNESSED_CASH_DROP`) |
| `abuse_cases` | `integer[]` | NOT NULL | Numbers of the threat model's abuse cases this item helps detect |
| `severity` | `text` | NOT NULL, CHECK in (`INFO`, `REVIEW`, `URGENT`) | |
| `actor_ref` | `uuid` | NULL | Who did it |
| `subject_document_ref`, `subject_doc_type` | `uuid`, `text` | NULL together | The sale, adjustment or payment; its number is read from the registry when shown |
| `amount_pesewas` | `pesewas` | NULL | A size, never negative |
| `summary` | `text` | NOT NULL | Enough detail to act on |
| `details` | `jsonb` | NOT NULL | The source event or record, and the fields kept by name; no contact or identity details |
| `raised_at` | `timestamptz` | NOT NULL | When it was recorded |
| `restricted_to` | `text` | NULL | A permission the reader must also hold (`cap.capital.read` for the investor books) |
| `projected_at` | `timestamptz` | NOT NULL | |

- Indexes on (`exception_date`, `branch_id`), (`kind`, `actor_ref`, `exception_date`) for rate-by-user reports.

### `rpt.exception_review` · LEDGER (B12 continued 3, CR-059)

An exception item marked reviewed with a note. Insert-only (`platform.reject_change`).

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `exception_item_id` | `uuid` | NOT NULL, UNIQUE | Once per item; no foreign key, so the projection can be rebuilt under it |
| `branch_id` | `uuid` | NULL, FK `mdm.branch` | |
| `item_actor_ref` | `uuid` | NULL | The person the item names, copied |
| `note` | `text` | NOT NULL, 1 to 500 characters | |
| `recorded_at`, `actor_id` | | LEDGER standard | |

- `ck_exception_review_not_own`: `item_actor_ref IS DISTINCT FROM actor_id`.

### `rpt.approval_fact`, `rpt.checkout_fact`, `rpt.payout_change_fact` · PROJECTION (B12 continued 3)

The facts the report needs across events: each approval decided (maker, checker, amount) for the approval pairs (R1); each storefront checkout by the keyed hash of its client address and how it ended, for R18; each payout detail change made (supplier or investor), for a payment within 24 hours after it (SA-17, abuse cases 13 and 70). Written only by their `SECURITY DEFINER` functions; emptied with the items by `rpt.clear_exception_projections()` on a rebuild. R18's threshold is AUD's setting `rpt.checkout_holding.unpaid_checkouts` (default 3, from 1, changed only by the Owner, who alone holds `rpt.exception_rules.manage`; B12 continued 4, ADR-0104), read as in force when each checkout ended, and kept on the item as `details.threshold`. The seeded farm's invented items (`pnpm db:seed`, A-392) carry a `seed:` source key, `(SEED)` and `details.seed`, have no event in the outbox, and a rebuild drops them.

### `rpt.unlinked_receipt_fact` · PROJECTION (B12 continued 6, migration 0378, A-400)

A till sale's receipt text held back for want of a link: the till sent no receipt token (`ntf.MessageSuppressed`, template `SALE_RECEIPT`, reason `NO_LINK`). The owner, 2026-11-25: "Count them, list only refusals." No item is raised; the daily report counts these sales per branch and day (`countLines`, abuse case 60), leaving out a sale with a `RECEIPT_TOKEN_REFUSED` item. Written only by `rpt.put_unlinked_receipt_fact`; emptied by `rpt.clear_exception_projections()` on a rebuild.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `message_ref` | `uuid` | PK | One row per message, so a redelivery or a rebuild counts it once |
| `event_ref` | `uuid` | NOT NULL | The outbox message that told of it |
| `sales_order_ref` | `uuid` | NOT NULL | The sale; counted once however many of its messages were held back |
| `branch_id` | `uuid` | NOT NULL, FK `mdm.branch` | |
| `fact_date` | `date` | NOT NULL | Africa/Accra day the message was held back |
| `suppressed_at` | `timestamptz` | NOT NULL | |

- Index on (`fact_date`, `branch_id`).

### `rpt.projection_checkpoint` · WORK (as built, B12 continued 3)

As above, with `last_recorded_at` (the recorded time of the last event read, for lag).
