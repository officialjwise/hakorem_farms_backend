# Table dictionary: `whl`

Owner: WHL module. Business accounts, credit control, standing orders, statements, ageing and dunning. Conventions are in `docs/DATA_MODEL.md`.

---

### `whl.business_account` · MASTER

Credit terms for a customer whose identity is `mdm.customer`.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `customer_id` | `uuid` | PK, FK `mdm.customer` | |
| `credit_limit_pesewas` | `pesewas` | NOT NULL DEFAULT 0 | |
| `payment_terms_days` | `integer` | NOT NULL DEFAULT 0, CHECK `>= 0` | Invoice due date |
| `account_manager_id` | `uuid` | NULL, FK `iam.principal` | |
| `overdue_hold_days` | `integer` | NOT NULL DEFAULT 30, CHECK `> 0` | Days overdue after which the account is held automatically |
| `status` | `text` | NOT NULL, CHECK in (`ACTIVE`, `ON_HOLD`, `CLOSED`) | |
| `hold_reason` | `text` | NULL | |
| `held_at` | `timestamptz` | NULL | |
| `exposure_pesewas` | `pesewas` | NOT NULL DEFAULT 0 | Outstanding invoices plus confirmed unbilled orders; maintained by subscribers |

Standard columns: `MASTER`. A change to the credit limit is audited and needs approval above a configured amount.

**As built in B10 continued (migration 0259, ADR-0088, A-313, A-314):** `exposure_pesewas` is **not stored**: exposure is read live in the confirming transaction (BIL's open items of the customer at every branch plus ORD's confirmed credit orders not invoiced) under this row's lock. Added: `branch_id` (NOT NULL, FK `mdm.branch`, never changed: the home branch reads and approvals are scoped to), `held_by` (FK `iam.principal`), `hold_document_id` (FK `platform.business_document`: the invoice that put it on hold), `limit_change_id` and `release_change_id` (FK `whl.account_change`), MASTER's `deleted_*`; `payment_terms_days` and `overdue_hold_days` are at most 365. `ck_business_account_hold`: `ON_HOLD` exactly when the reason, time and holder are set. `whl.business_account_guard` (HK010): an account opens with a nil limit; **every limit change, up or down, is written only with an APPLIED `CREDIT_LIMIT` change of this account for exactly that limit** (`ck_business_account_limit_approved`), and an account leaves `ON_HOLD` only with an APPLIED `RELEASE` change not used before (`ck_business_account_release_approved`); the customer and branch never change (HK004). The assigned price list is MDM's `mdm.customer_price_list`, set by `assignCustomerPriceList`.

**As built in B10 continued 2b (migration 0269, decision 4 on A-314):** `hold_automatic` (boolean, NOT NULL, default false): true exactly while the account is on a hold the overdue job placed (`ck_business_account_hold_automatic`), set only as it goes on hold and cleared only as it leaves (HK010). `whl.business_account_guard` lets an account leave a hold the system placed without a release change; every other hold leaves only with an approved, unused `RELEASE` change. False for holds placed before 0269.

### `whl.account_change` · DOCUMENT

Built in B10 continued (0259, CR-048). A credit limit or a release from hold asked by one person and decided by another; registered as an `ACCOUNT_CHANGE` business document (0258), the subject of IAM's `CREDIT_LIMIT_CHANGE` or `ACCOUNT_RELEASE` approval.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK, FK `platform.business_document` | |
| `customer_id` | `uuid` | NOT NULL, FK `mdm.customer` | |
| `kind` | `text` | NOT NULL, CHECK in (`CREDIT_LIMIT`, `RELEASE`) | |
| `credit_limit_pesewas`, `previous_limit_pesewas` | `pesewas` | NULL; set exactly for `CREDIT_LIMIT` | The limit asked and the one it replaces |
| `reason` | `text` | NOT NULL, 1 to 500 characters | Shown to the approver |
| `approval_request_id` | `uuid` | NOT NULL, UNIQUE, FK `iam.approval_request` | |
| `decision_reason` | `text` | NULL | |

Standard columns: `DOCUMENT` (`status` in `PENDING_APPROVAL`, `APPLIED`, `REJECTED`, `CANCELLED`; `posted_*` is the decision). `ck_account_change_checker`: **an APPLIED change was decided by someone other than its asker** (`posted_by <> created_by`). One pending per customer and kind (`uq_account_change_pending`). `whl.account_change_guard` (HK004): written `PENDING_APPROVAL`, decided once, content frozen.

### `whl.credit_override_request` · LEDGER

Built in B10 continued (0259, CR-046). An override asked for an order, with the asker's written reason (1 to 500 characters), the reasons (`reasons text[]`, a non-empty subset of `ON_HOLD`, `OVER_LIMIT`, `PAST_TERMS`) and the figures then: `limit_pesewas`, `exposure_pesewas` (before the order), `order_pesewas`, `over_limit_pesewas` (`ck_credit_override_request_over`: exposure plus the order less the limit, never below nil), `requested_by`, `approval_request_id` (UNIQUE). Insert-only; `recorded_at` is the application's clock (ADR-0067).

### `whl.credit_override` · LEDGER

An approved exception to the credit limit or an account hold. **As built in B10 continued (0259):** adds `request_id` (UNIQUE, FK `whl.credit_override_request`), `branch_id`, `reason`, `reasons`, `order_pesewas`, `over_limit_pesewas`, `requested_by` and `approved_by`; `ck_credit_override_checker` (`approved_by <> requested_by`) and `ck_credit_override_over` (the amount over is the exposure with the order less the limit). Read by `listCreditOverrides`; `whl.CreditOverrideApproved` carries it to the daily exception report (B12).

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `customer_id` | `uuid` | NOT NULL, FK `mdm.customer` | |
| `order_id` | `uuid` | NOT NULL, FK `ord.sales_order` | |
| `limit_pesewas` | `pesewas` | NOT NULL | The limit at the time |
| `exposure_pesewas` | `pesewas` | NOT NULL | Exposure including this order |
| `approval_request_id` | `uuid` | NOT NULL, FK `iam.approval_request` | Audited override |

Standard columns: `LEDGER`.

### `whl.standing_order` · DOCUMENT

A recurring order. Posted statuses: `ENDED`, `CANCELLED`.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK, FK `platform.business_document` | |
| `customer_id` | `uuid` | NOT NULL, FK `mdm.customer` | |
| `frequency` | `text` | NOT NULL, CHECK in (`WEEKLY`, `FORTNIGHTLY`, `MONTHLY`) | |
| `weekday` | `integer` | NULL, CHECK between 1 and 7 | |
| `day_of_month` | `integer` | NULL, CHECK between 1 and 28 | |
| `starts_on` | `date` | NOT NULL | |
| `ends_on` | `date` | NULL | |
| `next_run_on` | `date` | NULL | |
| `delivery_address_id` | `uuid` | NULL, FK `mdm.customer_address` | |

Standard columns: `DOCUMENT` (`status` in `ACTIVE`, `PAUSED`, `ENDED`, `CANCELLED`).

### `whl.standing_order_line` · DOCUMENT

Products on a standing order.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `standing_order_id` | `uuid` | NOT NULL, FK `whl.standing_order` | |
| `line_no` | `integer` | NOT NULL | |
| `product_id` | `uuid` | NOT NULL, FK `mdm.product` | |
| `qty` | `qty` | NOT NULL, CHECK `> 0` | Priced by the engine each time it runs |

- UNIQUE (`standing_order_id`, `line_no`).

### `whl.standing_order_run` · LEDGER

Each scheduled run of a standing order.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `standing_order_id` | `uuid` | NOT NULL, FK `whl.standing_order` | |
| `run_date` | `date` | NOT NULL | |
| `order_id` | `uuid` | NULL, FK `ord.sales_order` | The order created |
| `outcome` | `text` | NOT NULL, CHECK in (`CREATED`, `SKIPPED_ON_HOLD`, `SKIPPED_NO_PRICE`, `FAILED`) | |
| `recorded_at` | `timestamptz` | NOT NULL DEFAULT `now()` | |

- PK (`standing_order_id`, `run_date`): a run happens once per date.

**As built in B10 continued 3 (migrations 0272 and 0274, A-320):** `whl.standing_order` is registered as a `STANDING_ORDER` business document; it adds `branch_id` (never changed), `salesperson_id` (its maker, the salesperson of every order it makes), `weekdays integer[]` (the named days; the dictionary's one `weekday` is the contract's deprecated first of them), `interval_days` and the frequency `EVERY_N_DAYS`; `ck_standing_order_schedule` (each frequency with only its own fields), `ck_standing_order_next` (within the start and end), `ck_standing_order_posted` (ENDED or CANCELLED exactly when posted, and nothing due unless ACTIVE); `whl.standing_order_guard` (HK004): an ended order, and any order's customer, branch and maker, never change; `delivery_address_id` is not built (refused until B11). `whl.standing_order_line` adds `uom` and `retired_at`/`retired_by` (a change retires the lines in force, never deletes them; one live line per number and per product and unit; `whl.standing_order_line_guard`, HK004). `whl.standing_order_run` adds `reason` (set exactly when no order was made cleanly), `actor_id`, the outcomes `HELD_FOR_CREDIT` (the order made and left PLACED because the credit check refused it) and `MISSED`; `order_id` is UNIQUE and set exactly for CREATED and HELD_FOR_CREDIT (`ck_standing_order_run_outcome`); `recorded_at` is the application's clock (ADR-0067); insert-only.

### `whl.bad_debt_write_off_request` · DOCUMENT

Built in B10 continued 3 (0274, FR-WHL-012, ADR-0090, A-321). A write-off asked by one person and decided once by another; registered as a `BAD_DEBT_WRITE_OFF` business document, the subject of IAM's `BAD_DEBT_WRITE_OFF` approval (`whl.bad_debt.approve`: the Owner, and the Manager since 0379, A-402). Columns: `customer_id`, `billing_document_id` (FK `platform.business_document`), `amount_pesewas` (above nil), `reason` (1 to 500), `approval_request_id` (UNIQUE), DOCUMENT's standard columns (`status` in `PENDING_APPROVAL`, `APPLIED`, `REJECTED`, `CANCELLED`; `posted_*` the decision). `ck_bad_debt_write_off_request_checker`: an APPLIED request was decided by someone other than its maker. One waiting per document (`uq_bad_debt_write_off_request_pending`). `whl.bad_debt_write_off_request_guard` (HK004): written waiting, decided once, content frozen.

### `whl.bad_debt_write_off` · LEDGER

Built in B10 continued 3 (0274). The write-off applied, insert-only: `id` (its request), `customer_id`, `billing_document_id`, `branch_id`, `amount_pesewas`, `written_off_on` (the application clock's business day, read by the ageing as at a date), `journal_entry_id` (UNIQUE, the entry ◆ `whl.BadDebtWrittenOff` posted: Dr 6940 Cr 1200 against the customer), `requested_by`, `approved_by` (`ck_bad_debt_write_off_checker`: never the same), `recorded_at`, `actor_id`. `whl.bad_debt_write_off_check` (HK010 `ck_bad_debt_write_off_approved`): written only for an APPLIED request of the same customer, document and amount, its maker and its checker. A correction is a reversing row (BL-092).

### `whl.statement` · DOCUMENT

A customer statement for a period at one branch (FR-WHL-009). Posted status: `ISSUED`. Built in B08 continued 2d (migration 0242, ADR-0085, A-300): the figures are the customer's trade receivables (1200 against its `CUSTOMER` subledger party at the branch), read through FIN's `Journals.customerReceivablesIn` in the producing transaction.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK, FK `platform.business_document` | Registered as a `STATEMENT` document, owned by WHL (0240) |
| `statement_no` | `text` | NULL, UNIQUE; set exactly when `ISSUED` | `STM-<YEAR>-<BRANCH>-<SEQUENCE>`, from the `STATEMENT` series of the issue date's year |
| `customer_id` | `uuid` | NOT NULL, FK `mdm.customer` | |
| `period_start` | `date` | NOT NULL | |
| `period_end` | `date` | NOT NULL, CHECK `>= period_start` | Today at the latest, at most 366 days on (checked by the application) |
| `opening_pesewas` | `pesewas` | NOT NULL | Owed by the customer before the period; zero when in credit |
| `opening_credit_pesewas` | `pesewas` | NOT NULL | Held for the customer before the period; zero when owing (`ck_statement_opening`: one of the two is zero) |
| `invoiced_pesewas` | `pesewas` | NOT NULL | Invoices, receipts to the customer and debit notes |
| `paid_pesewas` | `pesewas` | NOT NULL | Payments |
| `credited_pesewas` | `pesewas` | NOT NULL | Credit notes |
| `other_charges_pesewas` | `pesewas` | NOT NULL | Refunds paid, payments reversed or allocations taken off, journals debited |
| `other_credits_pesewas` | `pesewas` | NOT NULL | Journals credited |
| `closing_pesewas` | `pesewas` | NOT NULL | Owed by the customer at the end; zero when in credit |
| `closing_credit_pesewas` | `pesewas` | NOT NULL | Held for the customer at the end (`ck_statement_closing`) |
| `issue_date` | `date` | NULL; set exactly when `ISSUED` | Business date in Africa/Accra |
| `archived_document_id` | `uuid` | NULL, FK `doc.archived_document`, UNIQUE where set | The archived rendering, set once by WHL's `whl.statement-archive-link` after DOC archives it |
| `currency` | `char(3)` | NOT NULL DEFAULT `'GHS'`, CHECK `= 'GHS'` | |

Standard columns: `DOCUMENT` (`status` in `DRAFT`, `ISSUED`; `posted_at`, `posted_by` set exactly when `ISSUED`).

- `ck_statement_balances`: opening less opening credit, plus invoiced and other charges, less credited, paid and other credits, equals closing less closing credit, exactly.
- `ck_statement_issued`: an `ISSUED` statement has its number, issue date and posting columns; a `DRAFT` has none. `ck_statement_archive`: only an issued statement is archived.
- UNIQUE (`customer_id`, `branch_id`, `period_start`, `period_end`) WHERE `status = 'ISSUED'` (`uq_statement_issued_period`): asking for the same period again answers the first.
- `whl.statement_guard` (HK004 `ck_statement_frozen`): written once; afterwards only `archived_document_id` is set, once, from null.
- Deferred `whl.statement_check` (HK010) at commit, on the header and on every line: the totals are the lines' sums by kind, one brought-forward line comes first, every running balance follows from the opening and the last is the closing (`ck_statement_totals`); an issued statement's number is the one `platform.allocate_number` gave it (`ck_statement_number`).
- Indexes: (`branch_id`, `id`); (`customer_id`, `period_end`).
- A customer in credit is shown with a closing balance of zero and the credit beside it (`closing_credit_pesewas`), each line's running balance marked `C` (A-300 (c)).
- **As built in B10 continued 2 (migration 0265, ADR-0089, A-317):** the ageing summary as at the period end, set when the statement is written and frozen with it: `ageing_as_of` (date), `ageing_current_pesewas`, `ageing_1_30_pesewas`, `ageing_31_60_pesewas`, `ageing_61_90_pesewas`, `ageing_over_90_pesewas`, `ageing_not_aged_pesewas`, `ageing_not_aged_credit_pesewas` (`pesewas`), all null on a statement written before 0265 (`ck_statement_ageing_set`); when set, dated the period end, one of the not-aged pair nil, and the buckets plus not aged less not aged credit equal closing less closing credit (`ck_statement_ageing_ties`). Deposits (2200) and store credit (2210) are not on the statement (A-317 (d)).

### `whl.statement_line` · LEDGER

The lines of a statement as produced: the brought-forward line first, then each 1200 line in ledger order (posting date, journal number, line). Insert-only (`platform.reject_change()`). Built in B08 continued 2d.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `statement_id` | `uuid` | NOT NULL, FK `whl.statement` | |
| `line_no` | `integer` | NOT NULL, CHECK `> 0` | From 1 |
| `line_date` | `date` | NOT NULL | The posting date; the period's first day for the brought-forward line |
| `kind` | `text` | NOT NULL, CHECK in (`OPENING`, `INVOICE`, `PAYMENT`, `CREDIT_NOTE`, `DEBIT_NOTE`, `REFUND`, `PAYMENT_REVERSAL`, `ADJUSTMENT`) | By the event that posted it and its side (ADR-0085) |
| `reference` | `text` | NOT NULL, 1 to 120 characters | The source document's number, or `Payment` or `Journal` and the journal's number |
| `debit_pesewas` | `pesewas` | NOT NULL | |
| `credit_pesewas` | `pesewas` | NOT NULL | |
| `balance_pesewas` | `pesewas` | NOT NULL | The running balance after the line |
| `balance_side` | `char(1)` | NOT NULL, CHECK in (`D`, `C`); `D` when the balance is zero | Who owes whom |
| `source_document_id` | `uuid` | NULL, FK `platform.business_document`; null exactly on the brought-forward line | |

Standard columns: `LEDGER`. PK (`statement_id`, `line_no`). `ck_statement_line_amounts`: the brought-forward line moves nothing; every other line is one debit or one credit. `ck_statement_line_direction`: invoices, debit notes, refunds and reversals are debits, credit notes and payments credits.

### `whl.dunning_policy` · MASTER

The reminder levels and when each fires.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `level` | `integer` | NOT NULL, UNIQUE, CHECK `> 0` | |
| `days_overdue` | `integer` | NOT NULL, CHECK `> 0` | When this level fires |
| `channels` | `text[]` | NOT NULL | SMS, email |
| `template_code` | `text` | NOT NULL | The notification template to use |

Standard columns: `MASTER`.

**As built in B10 continued 2 (0265, A-318):** `level` 1 to 10, unique among live rows (`uq_dunning_policy_level`, not on the whole table, since a replacement soft-deletes the live rows and writes new ones); `days_overdue` 1 to 365; `channels` one to three of `SMS`, `EMAIL`, `WHATSAPP` in order of preference; `template_code` `^[A-Z][A-Z0-9_]{1,59}$`. Replaced whole by `replaceDunningLevels`.

### `whl.dunning_notice` · LEDGER

Reminders sent, per invoice and level.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `customer_id` | `uuid` | NOT NULL, FK `mdm.customer` | |
| `billing_document_id` | `uuid` | NOT NULL, FK `bil.billing_document` | |
| `level` | `integer` | NOT NULL | |
| `outstanding_pesewas` | `pesewas` | NOT NULL | At the time of the notice |

Standard columns: `LEDGER`. UNIQUE (`billing_document_id`, `level`): each level is sent once per invoice.

**As built in B10 continued 2 (0265, A-318):** `billing_document_id` references `platform.business_document`; adds `branch_id` (the document's), `days_past_due`, `channels` and `template_code` (the level's, as queued), `notice_date` (business day) and `queued_at` (the application clock: the contract's `sentAt`), `recorded_at` and `actor_id`; `outstanding_pesewas` above nil. `whl.dunning_notice_check` (HK010 `ck_dunning_notice_order`, under an advisory lock on the document) refuses a level as low as or lower than one that has reached the document. Written with `whl.DunningNoticeDue` in the same transaction.

### `whl.dunning_notice_delivery` · LEDGER

Each reminder's delivery on its notice, per channel (B11 continued 13, the owner 2026-11-23, ADR-0099, migration 0346): written by NTF through `Dunning.recordDeliveryIn` in the transaction that records the message's state, so a failed reminder shows as failed. `DunningNotice.deliveries` is the latest per channel.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `dunning_notice_id` | `uuid` | NOT NULL, FK `whl.dunning_notice` | |
| `channel` | `text` | NOT NULL, CHECK in (`SMS`, `EMAIL`, `WHATSAPP`) | |
| `status` | `text` | NOT NULL, CHECK in (`SENT`, `DELIVERED`, `FAILED`) | |
| `message_ref` | `uuid` | NOT NULL | NTF's message; UNIQUE with `status` (`uq_dunning_notice_delivery`), so a report applied twice records once |
| `occurred_at` | `timestamptz` | NOT NULL | When the sender or the provider's report said so |

Standard columns: `LEDGER`. `platform.reject_change()` refuses UPDATE, DELETE and TRUNCATE. `whl.dunning_policy.template_code` on a live level is one of `PAYMENT_REMINDER_1` to `3` (`ck_dunning_policy_template`, migration 0346).

### `whl.ageing_snapshot` · PROJECTION

Receivables by age bucket per customer, as at a date.

| Column | Type | Constraints | Why |
| --- | --- | --- | --- |
| `customer_id` | `uuid` | NOT NULL, FK `mdm.customer` | |
| `as_of_date` | `date` | NOT NULL | |
| `current_pesewas` | `pesewas` | NOT NULL | Not yet due |
| `days_1_30_pesewas` | `pesewas` | NOT NULL | |
| `days_31_60_pesewas` | `pesewas` | NOT NULL | |
| `days_61_90_pesewas` | `pesewas` | NOT NULL | |
| `days_over_90_pesewas` | `pesewas` | NOT NULL | |
| `computed_at` | `timestamptz` | NOT NULL | |

- PK (`customer_id`, `as_of_date`). Computed from `pay.pub_open_item`. The live ageing report computes the same buckets for any date on request.

**Not built (B10 continued 2, ADR-0089):** ageing is read live as at any date from BIL's documents, PAY's dated allocations and FIN's 1200 in one snapshot; no projection is kept.
