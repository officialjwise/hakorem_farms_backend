# ADR-0122: Retention targets are registered by their owning modules, and a customer profile is kept while any module answers for them

- **Status:** Accepted (backend track, B13 continued 6; the two guard changes approved by the parent session on 2026-12-03)
- **Date:** 2026-12-03
- **Session:** B13 continued 6
- **Deciders:** backend track; the parent session for migrations 0421 and 0422

## Context

ADR-0121 built the retention job and its port: a module registers a `RetentionTarget` for a data category, and the daily `retention-run` job runs each `PURGE` or `ANONYMISE` policy through it. Only the platform's idempotency keys had a target. BL-150 names the other five categories with a policy and no target: `CART` (SHP, DC-23), `CUSTOMER_PROFILE` (MDM, DC-20: while the customer is active, plus 36 months after the last order), `NOTIFICATION_BODY` (NTF, DC-29), `SESSION` and `STAFF_ACCOUNT` (IAM, DC-27 and DC-26). Three things make them more than five deletes:

- **A customer's last order is not MDM's.** MDM (layer 3) holds the profile, but orders, quotes, invoices, payments, store credit, business accounts and standing orders live in ORD, QUO, BIL, PAY and WHL, all higher. MDM may not read their tables or import them (MODULE_BOUNDARIES rules 1 and 6). Anonymising a customer who still owes money, is owed store credit, holds an open account or has an order in progress would be wrong, and it cannot be undone.
- **Two of the columns are frozen by their own triggers.** `ntf.message` is a `DOCUMENT` whose guard lists `rendered_body` as never changing and makes a `DELIVERED` or `SUPPRESSED` message final. `iam.session_stays_revoked` refuses any change to a revoked session, and most sessions are revoked by the time they are 12 months past expiry. DATA_CLASSIFICATION L-3 already says a `DOCUMENT` column a retention job overwrites must be listed in that table's allowed-change trigger.
- **People must not disappear unseen.** A run that anonymises customers or staff accounts is a data-protection event someone should read the next day (COMPLIANCE 5.5).

## Options considered

1. **One target in AUD that reads every module.** Forbidden by the boundary rule, as ADR-0121 found.
2. **MDM keeps a `last_order_at` on the customer, written by ORD through MDM's index.** It covers orders only, not money owed, store credit or open accounts. Every path that creates an order would have to remember to call it, and the column would be empty for every existing customer.
3. **A second platform port beside the holders: each module that keeps customers in its business records registers an activity source.** A source answers, for a list of customers and a cutoff, which of them have a record of that module dated on or after the cutoff, or still open. MDM's target asks every source before it anonymises anyone. This keeps the boundary (each source is its owner's code over its own tables, called in the job's transaction) and needs no new column. A schema test checks that every schema with a foreign key to `mdm.customer` has a source or a stated exemption.

## Decision

Option 3, with the targets each registered by the module that owns the data.

- **The port.** `PersonalDataRegistry` gains `registerActivity` and `activitySourcesOf`, and `SubjectActivitySource` has `name`, `subjectType` and `activeIn(tx, subjectIds, since)`. ORD, BIL, PAY, QUO and WHL register one source each for `CUSTOMER` on module start:
  - ORD: an order placed, created or changed since the cutoff, or one not yet completed, cancelled or voided.
  - BIL: a billing document created or changed since the cutoff, a draft, or one with money still outstanding or refundable.
  - PAY: a payment received, created or changed since the cutoff, one still pending, or store credit held.
  - QUO: a request or quote created or changed since the cutoff, or still open.
  - WHL: a business account not closed or changed since the cutoff, or a standing order active, paused or changed since.

  SHP, DEL and NTF also reference customers. They are exempt (A-480): SHP's carts are purged after a month and its checkouts become orders, DEL's deliveries follow an order, and NTF's messages are about an order or a customer and are no business of their own. The integration test reads the foreign keys to `mdm.customer` from the catalogue and fails when a schema has neither a source nor an exemption.
- **`CUSTOMER_PROFILE` (MDM).** A customer is anonymised only when all of these hold: it has not been anonymised already; it and its addresses were created and last changed before the cutoff; its storefront login was neither made nor used since the cutoff; and no activity source answers for it. With no source registered, nobody is anonymised. The anonymisation is the same code as an erasure (ADR-0121), recorded with the reason `Retention period ended`. **No subject key is destroyed**, because the audit trail keeps its own 84-month period (DC-28) (A-482).
- **`CART` (SHP).** A cart unchanged since the cutoff and not under a live checkout loses its lines. It is deleted if nothing else names it. If a checkout or an abandoned-cart reminder (both kept for their own periods) names it, it stays as an empty shell with its contact phone cleared.
- **`NOTIFICATION_BODY` (NTF).** The rendered body is cleared on messages created and last changed before the cutoff that are no longer waiting to be sent (`SENT`, `DELIVERED`, `FAILED`, `SUPPRESSED`). Migration 0421 replaces `ntf.message_guard` with one change: `rendered_body` may go from a value to NULL in any status, and never back or to another value. A failed message whose body is gone cannot be retried: `retryNotificationMessage` refuses it with 422 `MESSAGE_NOT_RETRYABLE`, rule `BODY_REMOVED`.
- **`SESSION` (IAM, additive).** On every session whose absolute expiry is before the cutoff, revoked or not, the browser, the address it was opened from and the device label are cleared. Migration 0422 replaces `iam.session_stays_revoked` with one change: on a revoked session those three may each go to NULL, and nothing else may change.
- **`STAFF_ACCOUNT` (IAM, additive).** This applies to a staff account whose principal is disabled, where neither the principal nor the account has changed and nobody has signed in with it since the cutoff. The account loses its email (replaced by a marker that names nobody), its phone, password and second factor, and is soft-deleted. Each one is audited with its contact details sealed by the person's key. The principal keeps its display name, because every approval, posting and audit row the person made is read through it (A-481).
- **The two guard migrations, approved by the parent session on 2026-12-03.** Migration 0421 (`ntf.message_guard`) serves DC-29 (a message body is kept 12 months, then purged) and migration 0422 (`iam.session_stays_revoked`) serves DC-27 (a session's network details are anonymised 12 months after expiry). Each is the listing in the table's allowed-change trigger that DATA_CLASSIFICATION L-3 requires for a retention job to overwrite a column. Both are in the rollback walk's list (`test/integration/bil/archive-link-rollback.integration.spec.ts`), and each down step is the previous function exactly.
- **Only the retention job clears these.** No other application code clears a body or a session's network details. The periods are judged by the targets on the application clock (ADR-0067); neither trigger reads a clock. Each run is one `aud.retention_run` row with its count, and a run that changed rows writes an audit event `RETENTION_RUN`. The daily exception report raises it as `DATA_PROTECTION`, abuse case 90: `REVIEW` when customers or staff accounts were anonymised, `INFO` for a purge.

## Consequences

- An idle customer, an abandoned cart, an old message body, an expired session's network details and a long-departed member of staff's contact details are no longer kept past their periods. Every category with a `PURGE` or `ANONYMISE` policy now has a target.
- A module that later keeps customers in its business records must register an activity source, or be exempted with a reason, before the schema test passes.
- Someone with direct database access could still clear a body or a session's network details early. The guards no longer stop it. It would show only as a mismatch between `aud.retention_run`'s counts and the rows cleared. Abuse case 89 records the residual risk; detecting it automatically is BL-152.
- Rolling back 0421 or 0422 restores the old functions exactly. Values already cleared stay cleared.
- Forbidden: a retention target deleting or rewriting a `LEDGER` row or a posted document's frozen columns; any code other than the retention job clearing a message body or a session's network details; a trigger judging a retention period by its own clock.

## Verification

- `test/integration/aud/retention-targets.integration.spec.ts`:
  - The 0421 guard: a body goes to NULL in every status; NULL to a value and one value to another are refused; every other fixed column, the final states, the transitions and attempts are refused with the old error code `HK004`.
  - The 0422 guard: the three network details of a revoked session go to NULL; every other column, and NULL to a value, are refused with `HK003`; a live session changes as before.
  - The activity sources: one per schema with business records naming a customer, each answering for every customer with a record when the cutoff is long ago and only for open business when it is ahead.
  - The job:
    - CART: an idle cart is deleted, a named cart is emptied, a cart under a live checkout and today's cart are untouched.
    - CUSTOMER_PROFILE: an idle customer is anonymised with no key destroyed, while a customer whose login was used this year and every seeded customer with business are kept.
    - NOTIFICATION_BODY: an old delivered body is cleared, while an old queued one and today's are kept.
    - SESSION: old revoked and unrevoked sessions are cleared, and today's is kept.
    - STAFF_ACCOUNT: a long-disabled account is anonymised with its name kept and its audit sealed, while an active account and a recently disabled one are kept.
    - Every run is recorded; nothing in `ord.sales_order`, `bil.billing_document`, `pay.payment`, `inv.stock_movement` or `fin.journal_entry` changes; a second run does nothing; the daily report shows case 90.
    - A failed message whose body is gone is refused a retry.
  - A wrong caller: the job runs as the Scheduler only.
- Unit: `src/modules/ntf/domain/messages.spec.ts` (`BODY_REMOVED`) and `src/modules/rpt/domain/exceptions.spec.ts` (the `RETENTION_RUN` mapping).
