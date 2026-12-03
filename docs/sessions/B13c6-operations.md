# B13 continued 6: operations (split after the retention targets)

Date: 2026-12-03 · Branch `b13c6-operations`, from `main` at `4ee1ec3` (#168, B13 continued 5) · Status: **gate of the first item passed; phase split (A-486).** The local restore drill, the release checklist and the owner's release review order and the branch protection steps move to B13 continued 7, before B13 decisions.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What |
| --- | --- |
| A-480 | A customer is kept while any `CUSTOMER` activity source answers for them (ORD, BIL, PAY, QUO, WHL: business since the cutoff, or still open, owed or held), or while the profile, an address or the storefront login moved since the cutoff; SHP, DEL and NTF exempt, the exemption checked against the catalogue's foreign keys; with no source registered, nobody is anonymised |
| A-481 | A departed member of staff keeps their display name: `STAFF_ACCOUNT` clears the email (an `erased.invalid` marker), phone, password, lockout and second factor 12 months after the principal is disabled, soft-deletes the account and seals the contact details in the audit event |
| A-482 | Retention anonymises a customer profile with the erasure's own code (reason `Retention period ended`) and destroys no subject key (the audit trail keeps its 84 months, DC-28) |
| A-483 | A purged cart loses its lines and is deleted, or kept empty with its phone cleared when a checkout or reminder names it; a message body is cleared only once the message is sent, delivered, failed or suppressed; a failed message without its body is refused a retry (`BODY_REMOVED`, 2.66.0); migrations 0421 and 0422 approved by the parent session, citing DC-27, DC-29 and L-3 |
| A-484 | A retention run that changed rows writes `RETENTION_RUN`, on the daily exception report as `DATA_PROTECTION`, abuse case 90 (`REVIEW` for people, `INFO` for a purge); a clear made outside a run (case 89) is BL-152 |
| A-485 | CR-069 (`Health.minimumClientContract`) is B13 decisions item (10) (A-472) and is answered there; no shape is added here |
| A-486 | B13 continued 6 splits after the retention targets; the rest moves to B13 continued 7, before B13 decisions |

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Its open items are the hand-paid sandbox card cases and the live card key, both now B13 deploy's, which the owner has put on hold (A-473). This phase ran alone in lane B.

**Approved by main (the parent session, 2026-12-03):** migration **0421** (`ntf.message_guard`: `rendered_body` may go from a value to NULL in any status, never back or to another value) and migration **0422** (`iam.session_stays_revoked`: on a revoked session, `user_agent`, `ip_created` and `device_label` may go to NULL, nothing else). Built on main's five conditions: test-first guard walks keeping the old error codes (`HK004`, `HK003`); only the retention job issues the updates, each counted in `aud.retention_run`; no clock in either trigger; threat model row 89 with its detection parked as BL-152 (not cheap: a clear leaves no mark of its own beyond the run counts); both migrations in the rollback walk's list and recorded in ADR-0122 and A-483, citing DC-27, DC-29 and L-3.

## Baseline (before any change)

`pnpm test:coverage` on `4ee1ec3` (clean `main`): 426 files and **5,237 tests passed**, coverage 94.54 / 84.71 / 98.02 / 97.46 (statements, branches, functions, lines). Nothing red.

## Built

- **The port (ADR-0122).** `src/platform/privacy/personal-data.ts`: `SubjectActivitySource` (`name`, `subjectType`, `activeIn(tx, subjectIds, since)`) and `PersonalDataRegistry.registerActivity` / `activitySourcesOf`. ORD, BIL, PAY, QUO and WHL each register a `CUSTOMER` source over their own tables on module start (A-480). Added to MODULE_BOUNDARIES section 6.
- **`CART` (SHP, PURGE).** `CartRetention`: an idle cart under no live checkout loses its lines; deleted if nothing names it, kept empty with its phone cleared otherwise.
- **`CUSTOMER_PROFILE` (MDM, ANONYMISE).** `CustomerProfileRetention`: an idle customer (profile, addresses and login unchanged and unused since the cutoff, no source answering) is anonymised by `CustomerPersonalData.anonymiseIn` with the reason `Retention period ended`; no key destroyed (A-482). `CustomerLogins.eraseIn` takes the reason (IAM, additive).
- **`NOTIFICATION_BODY` (NTF, PURGE).** `MessageBodyRetention` clears `rendered_body` on messages past their period that are no longer waiting to be sent; migration 0421. `retryNotificationMessage` refuses a failed message whose body is gone with 422 `MESSAGE_NOT_RETRYABLE`, rule `BODY_REMOVED`.
- **`SESSION` and `STAFF_ACCOUNT` (IAM, additive).** `SessionRetention` clears an expired session's browser, address and device label (migration 0422). `StaffAccountRetention` anonymises a long-disabled staff account, keeping the display name (A-481), audited with the contact details sealed.
- **AUD and the daily report.** A run that changed rows writes `RETENTION_RUN`; RPT's sweep raises it as `DATA_PROTECTION`, abuse case 90, `REVIEW` for `CUSTOMER_PROFILE` and `STAFF_ACCOUNT`, `INFO` otherwise.
- **Migrations 0421 and 0422**, each with its down step restoring the previous function exactly; both in the rollback walk's list (`test/integration/bil/archive-link-rollback.integration.spec.ts`).
- **Tests.** `test/integration/aud/retention-targets.integration.spec.ts` (7): the two guard walks; the activity sources' coverage of every schema referencing `mdm.customer`; each source's answers; the whole job over the seeded farm (each category's count, the financial tables unchanged, a second run doing nothing, case 90 on the daily report, the `BODY_REMOVED` refusal); the job refused to any caller but the Scheduler. Unit: `BODY_REMOVED` in `ntf/domain/messages.spec.ts`, the `RETENTION_RUN` mapping in `rpt/domain/exceptions.spec.ts`. The B13 continued 5 retention test now expects every category targeted.

## Decisions

- **ADR-0122** (Accepted, backend track; 0421 and 0422 approved by the parent session): retention targets registered by their owners, a customer kept while any module answers for them. Indexed in ARCHITECTURE section 12.
- **ADR-0026 Amendments**: the split (A-486); B13 continued 7 inserted before B13 decisions; the B13 decisions opener names CR-069 with item (10).

## Security review (hakorem-security-review)

- **Boundaries:** TB6 the worker (the retention job runs as the Scheduler); TB2 the back office (the retry refusal); no new endpoint.
- **Checks:** the job is refused to any caller but the Scheduler (tested); no target touches a `LEDGER` row or a posted document's frozen columns (the financial tables are compared before and after); no clock in a trigger and no new `now()` in business SQL (the staff target uses the injected clock); no personal data in a log line or audit payload in clear (the staff contact details are sealed by the subject's key, as the erasure's are); no new permission and no grant changed.
- **New abuse paths:** 89 (a body or a session's details cleared early by someone with database access; blocked to value-to-NULL only and to the job in the application; residual detection BL-152), 90 (the job used to make a customer with business or a member of staff disappear; blocked by the activity sources and the staff rules, on the daily report as `DATA_PROTECTION`). Indexed in TEST_STRATEGY's abuse-case table.
- **Recorded limits:** a restore brings a destroyed key back until the erasures are re-applied (L-2, BL-151, B13 continued 7's restore drill).

## Contract requests (the frontend's `main`, fetched 2026-12-03)

- CR-001 to CR-068: answered before.
- **CR-069** (`Health.minimumClientContract`, the oldest console the API still serves): **deferred to B13 decisions**, where it is item (10) (A-472, A-485). It is named in that phase's opener; nothing is built here.

## Contract

**2.66.0**, minor. No field, parameter or schema of an existing operation changed. LOUD for one behaviour: `retryNotificationMessage` now refuses a failed message whose body was removed by retention (422 `MESSAGE_NOT_RETRYABLE`, rule `BODY_REMOVED`). The daily exception report's `DATA_PROTECTION` items gain the source `RETENTION_RUN`. `docs/CONTRACT_CHANGELOG.md` has the entry; `npx @redocly/cli lint contract/openapi.yaml` valid; `pnpm contract:generate` leaves no diff.

## Tests (this machine)

- **`pnpm test:coverage` after the last code change** (`d3c1a5f`, started 11:12:04 UTC): 427 files and **5,246 tests passed** in 998 s, statements **94.56 %**, branches **84.72 %**, functions **98.03 %**, lines **97.47 %**, every gate held. At or above the baseline on every figure.
- **`pnpm test:contract`**: 67 files, 157 tests passed. Unit: 2,604 passed. Typecheck and lint clean (the module boundary rule included); `npx @redocly/cli lint contract/openapi.yaml` valid; `pnpm contract:generate` leaves no diff.
- **Red runs on the way, each fixed at its cause:**
  - The first whole run (`8128e2d`, started 10:35:39 UTC) had 1 failing test in 427 files. `rpt/seeded-reporting` rolls back the last migration by name, and that is now 0422. Fixed in `9271bb5`.
  - The second run (`9271bb5`) passed every test (5,246), but functions were 98.01 %, 0.01 below the baseline. The cause was a vacuous check: the seeded trading day sells to no named customer, so ORD's and PAY's activity sources were checked against an empty set and never returned a row. The test now names a seeded customer on an order and a payment in a transaction it rolls back, and requires every source to answer for at least one customer. I proved the fix by breaking ORD's source on purpose: the test failed. Fixed in `d3c1a5f`.
  - The first targeted batch failed `aud/data-subject-requests`, which still expected B13 continued 5's untargeted categories. It now expects every category targeted.
- No test was skipped, retried or quarantined. No CI run was re-run.

## The seed

Not extended. The retention targets act only on data past its period, and the seeded farm is dated around its trading day, so nothing in it is past a period; running the job in the seed would change nothing, or, with a backdated clock, anonymise the invented customers the demos of later phases rely on. The seeded farm already holds every kind of row the targets read (carts, messages, sessions, staff accounts), which the integration test backdates in its own transaction.

## CI

A report cannot name the runs of the commit that adds it. Every run on the final head, push and pull_request, and main's push run on the merge commit, are named in the closing message to the parent session; the pull request merges only when each run on its head is green.

## Deferred

- **To B13 continued 7** (in this order): the local restore drill, timed, in OPERATIONS 9.6's format, re-applying the erasures completed after the backup (BL-151); the release checklist and the owner's release review order in `docs/DEPLOYMENT.md`; the branch protection steps after launch.
- **To B13 decisions:** CR-069 with item (10).
- **Parked:** BL-149 (requests about suppliers, investors and staff), BL-152 (a clear made outside a run, detected).

## Questions for the owner

- A-480 to A-484 (what keeps a customer, what a departed member of staff keeps, what retention leaves) await confirmation. A-474 to A-478 and A-461's question still stand.

## Next session

B13 continued 7 (`b13c7-operations`, from `main`), exactly as `docs/prompts/session-openers.md` carries it.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c6-operations.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read ADR-0121, ADR-0122, A-478 and A-486 in docs/ASSUMPTIONS.md, BL-151 in docs/BACKLOG.md,
docs/OPERATIONS.md section 9, docs/runbooks/restore-from-backup.md, docs/DEPLOYMENT.md sections 7 and 8, ADR-0022,
ADR-0025, ADR-0026 and docs/security/DATA_CLASSIFICATION.md section 5 (L-2).
Do not read any other document unless this phase needs it. Load hakorem-migration, hakorem-security-review,
hakorem-tests, hakorem-runbook, hakorem-release and hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 7 only, in this order: nothing here calls a real server, DNS, Paystack's live API or a live key.
(d) Operations, the rest: the restore drill against local Docker, with the time taken, in OPERATIONS 9.6's format,
    re-applying the erasures completed after the backup (BL-151); the release checklist and the owner's release
    review (what to review, in what order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch.
Split at the first part your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c7-operations.md, and merge into main when every run on the pull request
is green.
```
