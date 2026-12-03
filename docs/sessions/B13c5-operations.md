# B13 continued 5: operations (split after retention and data-subject requests)

Date: 2026-12-03 · Branch `b13c5-operations`, from `main` at `c77fc5d` (#167, B13 continued 4) · Status: **gate of the first item passed; phase split (A-479).** The retention targets not yet registered, the local restore drill, the release checklist and the owner's release review order and the branch protection steps move, in that order, to **B13 continued 6** (`b13c6-operations`), before B13 decisions. The pull request merges only when every run on its head is green; those runs are named in the closing message to the parent session.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What |
| --- | --- |
| A-474 | Only customers are data subjects a request is carried out for, through holders modules register (ADR-0121); suppliers, investors and staff are refused `SUBJECT_TYPE_NOT_HANDLED` (BL-149); an objection is a deletion or MDM's block; a correction is made through the owning module and recorded |
| A-475 | Eleven retention policies seeded from DATA_CLASSIFICATION 4.2, in months; the five statutory categories 84 months, archived offline, blocking a deletion, held by the database; only `IDEMPOTENCY_KEY` has a target this phase (the rest BL-150, B13 continued 6) |
| A-476 | The Owner and the Accountant hold the request permissions (carrying one out is `aud.data_request.process`, always with a step-up); only the Owner changes a policy; the Manager and every other role hold none; maker and checker always differ |
| A-477 | Every `process` needs a step-up; an export is always bulk; a customer's own request is not verified by being signed in; due 30 days after the Accra day received; one open request of a kind per subject |
| A-478 | A deletion anonymises the customer (`Erased customer`, `ANONYMISED`), overwrites and soft-deletes its addresses (region kept, phone `+10000000000`), closes the storefront login and revokes its sessions; nothing financial, stock, document or audit is touched |
| A-479 | B13 continued 5 splits after retention and data-subject requests; the rest moves to B13 continued 6, before B13 decisions |

The owner's decisions of 2026-12-03 relayed by the parent session are **recorded, not built** (commit `6bb14ae`): A-465 to A-468 and ADR-0120 approved; A-469 (the load target, 50 cashiers across the farm, the smallest VPS size measured locally and marked local estimate), A-470 (BL-148: the app never creates buckets and refuses to start if one is missing), A-471 (the Accountant's staff read narrowed to names and roles, LOUD if fields are lost) and A-472 (a minimum client version, additive, under an ADR) are items (7) to (10) of B13 decisions. The owner's plan change is recorded too (A-473): B13 deploy is on hold; the order is B13 continued 5, B13 continued 6 (this split), B13 decisions, then **B13 local** (`b13l-local-testing`), then stop and wait for the owner. A further owner decision is recorded the same way: B13 local allows the frontend's three local apps as origins in development only (`http://localhost:4173` the console and till, `http://127.0.0.1:4174` the investor portal, `http://localhost:3100` the shop), and a loopback origin in a production or staging configuration stops startup (item (7) of B13 local, A-473). This phase's own scope was not changed by any of them.

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Its open items are the hand-paid sandbox card cases and the live card key, both now B13 deploy's. This phase ran alone.

## Baseline (before any change)

`pnpm test:coverage` on `c77fc5d` (clean `main`): 423 files and **5,211 tests passed** in 1,170 s, coverage 94.54 / 84.71 / 98.01 / 97.45 (statements, branches, functions, lines). Nothing red.

## Built

- **The platform port (ADR-0121).** `src/platform/privacy/personal-data.ts`: `PersonalDataHolder` and its `PersonalDataRegistry` (with the farm's home branch), `RetentionTarget` and `RetentionTargets`, both platform singletons. AUD reaches personal data only through them and reads no other module's table.
- **The first holder.** MDM's `CustomerPersonalData` (`CUSTOMER`): describe, export (the customer with its TIN decrypted, its addresses, its login record) and erase (the customer anonymised in place, its addresses overwritten and soft-deleted, each change audited with its personal fields sealed by the subject key). IAM's new `CustomerLogins` reads and closes a customer-realm login (disabled, email replaced, password, phone and second factor removed, live sessions revoked with their address and browser cleared); any other realm is refused.
- **Retention (FR-AUD-010).** `aud.retention_policy` (MASTER, eleven policies seeded, A-475), `aud.retention_run` (LEDGER). The database holds the statutory floor (`ck_retention_policy_statutory`: a blocking category keeps at least 84 months and is only archived offline or kept) and the guard (`trg_retention_policy_guard`: category, classification and blocking never change, nothing removed). `listRetentionPolicies`, `updateRetentionPolicy` (the Owner, step-up, at the version read). The worker's daily `retention-run` job (04:00, as OPERATIONS section 7 schedules it) runs each `PURGE` or `ANONYMISE` policy through its registered target and records each run; the first target is the platform's idempotency keys (`Idempotency.purgeIn`), and every other category is listed as untargeted and left alone (BL-150).
- **Data-subject requests (FR-AUD-009).** `aud.data_subject_request` (DOCUMENT, `DSR-<year>-<branch>-<n>`, frozen once completed or rejected; `ck_data_request_released`, `ck_data_request_rejected`, `ck_data_request_verified`, `uq_data_request_open`). Staff log a request (`createDataSubjectRequest`) or a signed-in customer asks for their own (`createMyDataRequest`, 202); `verifyDataSubjectIdentity` records how a person checked identity, and nothing is released or changed before it; `processDataSubjectRequest` (its own permission, `aud.data_request.process`, always with a step-up): an export is one CONFIDENTIAL JSON file behind the file store's signed link, a deletion asks a `DATA_DELETION` approval (202) and runs in the approval's own transaction once a different holder of `aud.data_request.approve` approves with a step-up, destroying every subject key the holders return and naming the `retainedCategories`; a correction is recorded. A refused approval returns the request to `VERIFYING`. `rejectDataSubjectRequest`, `listDataSubjectRequests`, `getDataSubjectRequest`.
- **The daily exception report.** New kind `DATA_PROTECTION` (migration 0420): a deletion asked and a deletion done (case 87, REVIEW), a policy change (case 88, URGENT when shortened). A data-subject export is `BULK_EXPORT` with cases 9 and 86 and the request as its subject.
- **Migrations 0416 to 0420:** the document type, AUD's schema and tables, five permissions and the `DATA_DELETION` approval policy, the grants (A-476), the exception kind. 0420's down step keeps the wider check (forward fix only: seeded items carry the new kind). All five are in the rollback walk's list.
- **Tests:** `test/integration/aud/data-subject-requests.integration.spec.ts` (13): every operation refused to the wrong role (403) and the customer realm (401), the Accountant refused a policy change; the statutory floors refused by the API and by the database; the Owner shortening a policy, on the report as URGENT case 88; the retention job purging an old key and recording its run; an export behind identity and step-up, on the report as `BULK_EXPORT` cases 9 and 86; the refusals (`SUBJECT_UNKNOWN`, `RECEIVED_IN_FUTURE`, `ALREADY_OPEN`, `SUBJECT_TYPE_NOT_HANDLED`); a rejection frozen; a deletion's maker refused as checker (`MAKER_CANNOT_CHECK`), the Manager and the Cashier refused, the customer anonymised, the login closed, the keys destroyed, the orders untouched, `retainedCategories` named, on the report as `DATA_PROTECTION` case 87; a refused approval; the customer's own request. Unit: `aud/domain/data-requests.spec.ts` (7) and the findings' mapping in `rpt/domain/exceptions.spec.ts`. The wrong-role test was made red on purpose (the Manager granted `aud.data_request.read`) and the grant reverted. The nine operations joined the handler walk and the identifier walk.

## Decisions

- **ADR-0121**: personal data holders and retention targets register with the platform; a deletion anonymises in place (Accepted, backend track). Indexed in ARCHITECTURE section 12; the two ports added to MODULE_BOUNDARIES section 6.
- **ADR-0026 Amendments**: the owner's decisions and plan change recorded; the split (A-479).

## Security review (hakorem-security-review)

- **Boundaries:** TB2 the back office (eight staff operations), TB1 the storefront (the customer's own request), TB6 the worker (the retention job).
- **Checks:** every handler authorises (deny by default, at the request's branch), every staff operation refuses an integration's key and a customer session; changing a policy and every `process` need a fresh step-up; maker and checker differ (IAM's approval refuses the maker); identity is recorded before anything is released, in the database as in code; the export is CONFIDENTIAL, read only through a signed link and audited as bulk; the deletion never deletes or rewrites a financial, stock, audit or document row and destroys the subject keys so sealed audit fields become unreadable; no personal value in a log line, an error, an audit payload outside its sealed fields, or an exception item (the item names the request number and the people, never the subject's data); the seed's subject is invented and nothing is erased by it.
- **New abuse paths, each on the daily exception report:** 86 (a false request exports someone's data, `BULK_EXPORT`), 87 (a customer erased to hide fraud, `DATA_PROTECTION`), 88 (a retention period shortened to purge evidence, `DATA_PROTECTION`, URGENT). Indexed in TEST_STRATEGY's abuse-case table.
- **Recorded limits:** personal data in clear in `LEDGER` rows (DATA_CLASSIFICATION L-1) is not reached by a deletion; a restore from an older backup brings a destroyed key back until the erasures are re-applied (L-2, BL-151, B13 continued 6's restore drill).

## Contract requests (the frontend's `main` at `18b3ee2`)

- CR-001 to CR-068: answered before. No new request since.

## Contract

**2.65.0**, minor: the nine planned retention and data-subject operations implemented. No field, parameter, status or schema of an implemented operation changed. LOUD only for planned details: the staff operations list `staffSession` only, `processDataSubjectRequest` needs step-up for every kind, `createMyDataRequest` answers 202 without the request's number, two new error codes, and the response enum `ExceptionKind` gains `DATA_PROTECTION`. `pnpm contract:generate` leaves no diff; `npx @redocly/cli lint` valid.

## Tests (this machine)

- **`pnpm test:coverage` after the last code change** (`cf2f706`; the commits after it change documents and contract tests only): 426 files and **5,237 tests passed** in 1,064 s, statements **94.54 %**, branches **84.71 %**, functions **98.02 %**, lines **97.46 %**, every gate held (RPT's domain at 100 % branches). At or above the baseline on every figure.
- **`pnpm test:contract`** after the last change (`6dd9af4`): 67 files, 157 tests passed. Typecheck and lint clean; `npx @redocly/cli lint contract/openapi.yaml` valid; `pnpm contract:generate` leaves no diff.
- **Red runs on the way, each fixed at its cause and recorded:**
  - The first whole-suite run (`8fa58a2`, started 08:00:48 UTC) had 4 failing tests in 6 files.
    - Four came from this phase. The approval probes borrowed `DATA_DELETION` as a spare kind, so they now use a kind of their own. The identifier walk now lists three operations that take no identifier. `x-requires-step-up` on `processDataSubjectRequest` disagreed with its permission (CR-007), so carrying a request out is now its own permission, `aud.data_request.process`, requiring step-up. The retention job's name and time did not match OPERATIONS section 7, so it is now `retention-run` at 04:00.
    - Two were flaky, both fixed in their own commits. `api/webhooks` lost abuse case 80 when the file started between about 08:08 and 08:19 UTC, because its clock crossed midnight. I reproduced this on purpose with an 08:15 start, then gave the file 18 hours of day room. `platform/database-pool`'s default-JIT probe ran past its own 5 s statement timeout while loading PostgreSQL's LLVM provider under load. I reproduced this on purpose with a 5 ms timeout; the probe pool now allows 60 s, and no CI timeout changed.
  - The second run (`6f760db`) passed every test but missed RPT's 100 % branch gate on the new data-protection mapping. The third passed, with branches 0.01 below the baseline. Unit and integration tests for the new branches brought it back.
  - The first contract run missed the drift count, the request schemas of the AUD operations and the approval probe beside AUD's handler; all three are fixed.
- No test was skipped, retried or quarantined. No CI run was re-run.

## The seed

The Accountant logs, verifies and processes a deletion request for an invented customer (`Ama Serwaa (SEED)`), leaving it waiting for a second person; nothing is erased. The daily exception report's seeded day carries a `DATA_PROTECTION` item.

## CI

A report cannot name the runs of the commit that adds it. Every run on the final head, push and pull_request, and main's push run on the merge commit, are named in the closing message to the parent session; the pull request merges only when each run on its head is green.

## Deferred

- **To B13 continued 6** (in this order): the retention targets not yet registered (BL-150: carts, customer profiles, message bodies, sessions, staff accounts); the local restore drill, timed, re-applying the erasures completed after the backup (BL-151); the release checklist and the owner's release review order; the branch protection steps.
- **Parked:** BL-149 (requests about suppliers, investors and staff).
- **Built in B13 decisions:** BL-148 (decided by the owner, A-470), with A-469, A-471 and A-472.

## Questions for the owner

- A-474 to A-478 (who handles requests, what a deletion leaves, the periods) await confirmation. A-461's question (the client address in the proxy's access log) still stands.

## Next session

B13 continued 6 (`b13c6-operations`, from `main`), exactly as `docs/prompts/session-openers.md` carries it.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c5-operations.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read ADR-0121, A-474 to A-479 in docs/ASSUMPTIONS.md, BL-150 and BL-151 in docs/BACKLOG.md,
docs/OPERATIONS.md section 9, docs/runbooks/restore-from-backup.md, docs/DEPLOYMENT.md sections 7 and 8, ADR-0022,
ADR-0025, ADR-0026, docs/data-model/aud.md and docs/security/DATA_CLASSIFICATION.md sections 4 and 5.
Do not read any other document unless this phase needs it. Load hakorem-migration, hakorem-module,
hakorem-security-review, hakorem-tests, hakorem-runbook, hakorem-release and hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 6 only, in this order: nothing here calls a real server, DNS, Paystack's live API or a live key.
(d) Operations, the rest: the retention targets not yet registered (BL-150: carts, customer profiles, message bodies,
    sessions, staff accounts), each registered by its owning module, test-first, never touching a LEDGER row or a
    posted document; the restore drill against local Docker, with the time taken, in OPERATIONS 9.6's format,
    re-applying the erasures completed after the backup (BL-151); the release checklist and the owner's release
    review (what to review, in what order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch.
Split at the first part your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c6-operations.md, and merge into main when every run on the pull request
is green.
```
