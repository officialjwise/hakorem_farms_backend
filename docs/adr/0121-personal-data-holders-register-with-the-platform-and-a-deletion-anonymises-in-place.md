# ADR-0121: Personal data holders register with the platform, and a deletion anonymises in place

- **Status:** Accepted (backend track, B13 continued 5; ADR-0026 schedules retention and data-subject requests into B13)
- **Date:** 2026-12-03
- **Session:** B13 continued 5
- **Deciders:** backend track

## Context

Act 843 gives a data subject the right to a copy of their personal data (sections 32 and 35) and to its correction or deletion (section 33), and section 24 forbids keeping it longer than needed (COMPLIANCE sections 5.3 and 5.5, DATA_CLASSIFICATION section 4.2). `docs/data-model/aud.md` places `aud.retention_policy`, `aud.retention_run` and `aud.data_subject_request` in AUD, which is layer 3, beside MDM. The personal data itself lives in the modules that own it: MDM's customers and addresses, IAM's storefront logins and sessions, SHP's carts, NTF's message bodies, and so on. AUD may not read or write another module's table (MODULE_BOUNDARIES section 1), cannot import MDM (same layer) and must not be imported by the modules below it. Two other constraints bind the design: financial, stock, audit and document rows are insert-only or frozen once posted (ADR-0012), and the audit trail's personal fields are sealed with a per-subject key that a deletion destroys (ADR-0022).

## Options considered

1. **AUD reads and anonymises every module's tables directly.** Simple, and forbidden by the boundary rule and the schema grants.
2. **Each module subscribes to a `DataSubjectErasureApproved` event through the outbox.** Keeps the boundary, but the deletion would complete in several transactions after the approval; a holder that fails leaves the request `COMPLETED` with personal data still in place, and an export cannot be assembled from events at all.
3. **A platform port: each holder registers an object that describes, exports and erases its own subject's data in the caller's transaction; AUD calls every registered holder for the subject type.** Keeps the boundary (the holder is the owning module's code over its own tables), runs the whole deletion in the approval's own transaction, and makes an export one consistent read. The same shape serves retention: each owning module registers the target that purges or anonymises its own category.

## Decision

Option 3.

- `src/platform/privacy/personal-data.ts` defines `PersonalDataHolder` (`name`, `subjectType`, `describeIn`, optional `subjectOfLoginIn`, `exportIn`, `eraseIn` returning the subject keys to destroy) with its `PersonalDataRegistry`, which also holds the farm's home branch provider (`registerHomeBranch`, `homeBranchIn`), and `RetentionTarget` (`category`, `action`, `applyIn(tx, cutoff)`) with its `RetentionTargets`. Both registries are platform singletons exported by `PlatformModule`. A subject type with no holder is refused (`SUBJECT_TYPE_NOT_HANDLED`); a category with no target is listed by the job as untargeted and nothing is touched.
- MDM registers the first holder, `CustomerPersonalData` (`CUSTOMER`), on module start, with the home branch (the first active branch that is not a test branch). For the storefront login it calls IAM's new `CustomerLogins` (`describeIn`, `eraseIn`, refusing any principal outside the customer realm) through IAM's index; MDM already imports IAM.
- A deletion **anonymises in place**: the customer keeps its id, number and history, its name becomes `Erased customer`, its phone, phone hash, email, TIN and marketing consent are cleared and its status becomes `ANONYMISED`; each live address is overwritten and soft-deleted (the region is kept for the tax records); the linked login is disabled, its email replaced, its password and phone cleared, its second factor removed and its live sessions revoked. Every change is audited with its personal fields sealed by the subject's key, and AUD then destroys every key the holders returned (ADR-0022), so the audit log's personal fields become unreadable without a stored byte changing.
- A deletion runs only from IAM's `DATA_DELETION` approval handler, in the approval's transaction, after a different person holding `aud.data_request.approve` approves with a step-up (ADR-0017). Carrying a request out is its own permission, `aud.data_request.process`, which always needs a fresh step-up. Nothing is released or changed before a person has recorded how the requester's identity was checked; the database holds that rule (`ck_data_request_released`).
- Financial, stock, audit and document rows are never deleted or rewritten. The categories that block a deletion request (`FINANCIAL_DOCUMENT`, `AUDIT_EVENT`, `STOCK_RECORD`, `ORDER_HISTORY`, `DELIVERY_EVIDENCE`) are named on the request as `retained_categories`, and the database keeps each of them at least 84 months, archived offline or kept, never purged or anonymised (`ck_retention_policy_statutory`, COMPLIANCE section 7, DATA_CLASSIFICATION L-3).
- The worker's daily `retention-run` job (04:00, OPERATIONS section 7) runs each `PURGE` or `ANONYMISE` policy through its registered target and records one `aud.retention_run` row per policy run. The first target is the platform's idempotency keys, registered by AUD (`Idempotency.purgeIn`).

## Consequences

- A module that holds personal data becomes answerable for it by registering a holder; until it does, a request about its subject type is refused rather than half-answered (BL-149), and a category without a target is not purged (BL-150).
- The deletion's whole effect commits or rolls back with the approval. A holder's failure fails the approval; the request stays `PENDING_APPROVAL`.
- Personal data already written into `LEDGER` rows in clear (DATA_CLASSIFICATION L-1) is not reached by a deletion; it is a recorded limit, not changed here.
- A restore from a backup taken before an erasure brings the destroyed key back (L-2); the restore must re-apply every erasure completed since (BL-151).
- Forbidden: AUD reading or writing another module's table; a holder deleting or updating a row of a `LEDGER` table or a posted `DOCUMENT`; a deletion outside the approval handler.

## Verification

- `test/integration/aud/data-subject-requests.integration.spec.ts`: wrong roles refused on every operation (403, the customer realm 401); the policies' statutory floors refused by the API and by the database; the retention job purging an old idempotency key and recording its run; an export behind identity and step-up, on the daily report as `BULK_EXPORT` with cases 9 and 86; a deletion's maker refused as checker (`MAKER_CANNOT_CHECK`), the Manager and the Cashier refused, the customer anonymised, the login closed, the keys destroyed, the retained categories named and the orders untouched, on the daily report as `DATA_PROTECTION`; a refused approval returning the request to `VERIFYING`; the customer's own request.
- Unit: `src/modules/aud/domain/data-requests.spec.ts` (the request's steps and refusals) and `src/modules/rpt/domain/exceptions.spec.ts` (the findings' mapping).
