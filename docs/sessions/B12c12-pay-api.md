# B12 continued 12: a payment's waiting approval (split before the public API)

Date: 2026-12-01 · Branch `b12c12-pay-api`, from `main` at `995cea1` (#158, B12 continued 11) · Status: **phase split (A-431): CR-067 built to its gate and BL-108 confirmed; the public API moves to B12 continued 13.** The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both B13's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-429 | **Which waiting approval a record shows, and whose roles `waitsOn` names.** A payment shows its own waiting reversal, else the oldest waiting resolution of a check about it; a check its own resolution, else its payment's reversal (oldest by when asked, then id). `roleCodes`: the sorted codes of live roles holding the policy's approver permission through a current branch-wide grant at the branch **of an active person other than the requester** (a role only the requester holds there is left out; an empty list means nobody else there can decide it); no person named. `REVERSE_NOT_RECEIVED` only for `MOBILE_MONEY_NOT_RECEIVED`. Sent on every answer of both shapes, lists and writes included, with no new permission. | Owner |
| A-430 | **PAY's requests carry no expiry.** `reversePayment` and `resolveReconciliationBreak` ask with no `expiresAt` (as built in B09a continued 1b and 1c), so they read `PENDING` until decided or cancelled; the read answers `EXPIRED` past any stored `expiresAt` (the inbox's rule), proved by giving one an expiry in the test. Giving PAY's requests an expiry would change an existing shared behaviour and is not done. | Owner |
| A-431 | **The split.** Built and merged here: CR-067 (ADR-0111, A-429, A-430, contract 2.59.0) and BL-108's confirmation. Moved to **B12 continued 13** (`b12c13-public-api`, before B09r): the public API (integrations and keys, signed outbound webhooks, the accounting export, abuse cases 77 onward, the seeded API client), with split points between keys, webhooks and the export. | Parent session |

A-299 and A-432 to A-439 are unused and stay with lane B's block; so are ADR-0112 to ADR-0114, BL-137 to BL-149 and threat model rows 77 to 82 (kept for the public API).

**ADR conflicts: none. No stop.** **ADR-0111** (new, Proposed): a payment and a check show the approval waiting on them from PAY's own waiting records and a new read-only IAM read by subject, by permission and role code, never by person. **Contract 2.59.0, minor, LOUD:** `Payment` and `ReconciliationBreak` each gain one required, nullable field (`pendingApproval`); no field, parameter or status removed, renamed or retyped; no operation added. **Phase split** (A-431, ADR-0026 Amendments, new opener section "B12 continued 13").

**For the parent session to schedule:**
- **B12 continued 13 — The public API** (inserted in the openers before B09r): FR-API-007 to FR-API-010 and FR-API-012, threat model rows 77 onward, the seeded API client with no usable secret. A whole new module (`api` schema, the `apiKey` security scheme's authentication, the planned `listIntegrations` to `createAccountingExport` operations, the webhook worker): larger than this context could carry to a merged gate after CR-067.

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B12 continued 12 (`b12c12-pay-api`, from `main` `995cea1`), the only agent building.
2. **Scope:** the opener's, with the parent session's correction (BL-108 is built: confirm, never rebuild), in its order: CR-067, BL-108's confirmation, the public API; split at the first boundary this context would reach to a merged gate: CR-067 and BL-108 here, the public API to B12 continued 13.
3. **Gate (for what was built):** `getPayment` and `getReconciliationBreak` answer `pendingApproval` in CR-067's shape for every caller who may read them (a waiting reversal on the payment and a check about it; a waiting confirmation or resolution on both; null once decided or cancelled; `EXPIRED` past `expiresAt`; `approvalRequestId` opens nothing without `iam.approval.read`); BL-108's test holds and its break reaches the daily exception report. **Passed** (below).

## Baseline (before any change)

`pnpm test:coverage` on `main` at `995cea1` (2026-12-01), nothing changed in the worktree while it ran: **399 files, 4,936 tests passed, none failed or skipped.** Statements 94.47 %, branches 84.47 %, functions 98.01 %, lines 97.42 %.

## Contract changes

**2.59.0, minor, LOUD for two existing answers** (entry in `docs/CONTRACT_CHANGELOG.md`):
- `Payment.pendingApproval` and `ReconciliationBreak.pendingApproval`, required and nullable, on every operation that answers either shape (`getPayment`, `listPayments`, `listUnmatchedPayments`, `recordPayment`, `initiateMobileMoneyCharge`, `checkPaymentStatus`, `allocatePayment`, `unallocatePayment`, `reversePayment`'s stored answer, `clearCheque`, `getReconciliationBreak`, `listReconciliationBreaks`).
- New schemas `PendingApproval` (`approvalRequestId`, `kind`, `status` `PENDING`/`EXPIRED`, `action`, `summary`, `amountPesewas`, `currency`, `requestedBy`, `requestedAt`, `expiresAt`, `waitsOn`) and `ApprovalWaitsOn` (`permission`, `roleCodes`, `requesterCanDecide: false`).
- `getPayment`'s and `getReconciliationBreak`'s examples show one waiting; every other example shows null. 617 operations from code, 52 planned; Redocly clean, no warnings.

## Built

| Item | What |
| --- | --- |
| IAM (additive) | `Approvals.waitingOnSubjectsIn(tx, kind, subjectIds)` and `WaitingApproval` through `index.ts`; `ApprovalStore.pendingOfSubjects` and `approverRoleCodes` (read only; no existing function's answer changed; no permission added). |
| PAY domain | `pending-approval.ts`: the five actions and which waiting approval a record shows (`firstWaiting`); 100 percent (the `pay/domain` gate). |
| PAY application and infrastructure | `PendingApprovals` (`ofPaymentsIn`, `ofBreaksIn`); `PaymentStore.pendingReversalsOf` and `ReconciliationStore.pendingResolutionsAbout` (unlocked reads); `Payments` and `BreakQueue` answer `pendingApproval` on every view. |
| Contract | 2.59.0 as above; the twelve PAY fragments' examples. |
| Docs | ADR-0111 and its index row; A-429 to A-431; ADR-0026 Amendments (BL-108 corrected, the split); the openers (B12 continued 12's BL-108 text and gate corrected, the new B12 continued 13 section and reference row); the IAM and PAY cards; `docs/API.md` section 11. |

No migration, no new permission, no new event, no new grant (the rollback walk and the role list are unchanged).

## Decided

ADR-0111. The rest are A-429 and A-430.

## The gate, proved by running it

- `test/integration/pay/pending-approval.integration.spec.ts` (8 tests; every expected value read by SQL from IAM's request, its policy and the principal, never from the answer): null while nothing waits, for the Owner, Manager, Accountant, Cashier and Sales on the payment and its list, and the three readers of checks; **a waiting reversal** (`REVERSE_OTHER`, `pay.reversal.approve`) on the payment, its list, a check about it and the checks' list, for every reader; **a Cashier and a Sales person see the field but are refused the request and the inbox (403)**, a Storekeeper is refused the payment; null once approved (the cheque `FAILED`); **a waiting resolution** (`RESOLVE`, `pay.reconciliation.approve`) on the check and its payment for every reader; null once rejected and once its maker cancels it (the check still `OPEN`); **each record's own first** when a reversal and a resolution both wait; **`EXPIRED` past `expiresAt`**; and at a second branch, **a role only the requester holds there is left out** (`roleCodes` `[MANAGER]`) and no approver's name appears. **Seen red:** all 7 first tests failed before the code; with the requester's exclusion removed from the role query, the second-branch test failed.
- `test/integration/pos/unverified-clearing.integration.spec.ts`: **a waiting confirmation** (`CONFIRM_RECEIVED`) of an offline mobile money tender shows on the check and on its payment for the Owner, Manager and Accountant, the shop's Cashier is refused the request (403), and both are null once approved.
- **BL-108 confirmed:** `test/integration/pay/payment-edge-cases.integration.spec.ts`'s BL-108 test holds unchanged and now also settles the outbox and reads the Owner's daily exception report: one URGENT `RECONCILIATION_BREAK` item, `PROVIDER_PAID_AFTER_FAILURE`, against the payment, 41,000 pesewas, branch DDW, case 73. Nothing needed fixing.
- Unit: `src/modules/pay/domain/pending-approval.spec.ts` (5 tests; seen red before the code).
- Contract: `test/contract/b12c12/pending-approval.contract.spec.ts` (`Payment`, `PendingApproval`, `PaymentPage`, `ReconciliationBreak`, `ReconciliationBreakPage`, null and waiting); every existing PAY contract spec validates the new required field.

## Security review (hakorem-security-review)

Boundaries crossed: TB2 back office (two reads widened by one field), TB8 the database (two read queries in IAM, two in PAY). SECURE_CODING_STANDARDS.md run item by item: SC-01 (no new input), SC-02 (each read authorised in its handler first, as before, by permission and branch; the field needs nothing more, as CR-067 asks; the request itself still needs `iam.approval.read` at its branch, tested for a Cashier and a Sales person), SC-03 and SC-04 (parameterised SQL only), SC-05 (the request's own integer amount, no arithmetic), SC-06 (no new write; idempotency unchanged), SC-07 and SC-08 (no new log line; `waitsOn` carries role codes only, never a person, A-429; `requestedBy` names the maker, as the inbox and the payment's own `driver` already name staff to readers), SC-09 to SC-14 (no cookie, CORS, rate-limit group, upload, webhook or outbound call), SC-15 and SC-16 (no empty catch; the existing envelope), SC-17 (maker and checker unchanged: `requesterCanDecide` is always false and the role list leaves out a role only the requester holds; the database's own check still refuses the maker), SC-18 (no restricted field), SC-19 to SC-21 (no URL, dependency or secret), SC-22 and SC-23 (nothing financial written), SC-24 (reads are not audited, as before). **Disclosure:** a Cashier now learns that a reversal or resolution waits, its summary and amount and who asked; the amount is the payment's own, which the Cashier already reads, and the owner asked for exactly this (CR-067). **No new abuse path, so no new threat model row**; rows 77 to 82 stay free for the public API. Not applicable, with reason: identity, sessions, payments taken, webhooks, uploads and exports (none touched).

## Contract requests (the frontend's `main` at `531d99d`)

- **CR-067:** **implemented** in 2.59.0, in the requested shape, with two named additions: `currency` beside `amountPesewas` (the money convention) and `waitsOn` as `{ permission, roleCodes, requesterCanDecide }`. Point 4's alternative (a `subjectId` filter on `listApprovals`) is not built: the field was preferred and needs no second call or permission.
- Every other request is answered as the last reports left them. Nothing declined.

## Seed

Not extended. CR-067 adds a read over what the seeded farm already holds; a seeded waiting reversal or resolution would change the seeded approvals and exception report rows that later phases count, for no new rule. The seeded API client (no usable secret) belongs to the public API and moves with it to B12 continued 13. No password, token or key seeded; no place outside the seeded farm named.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **401 files, 4,949 tests passed, none failed or skipped**, on `dfdda3c` (2026-12-01) after the last code and spec change: statements 94.49 %, branches 84.5 %, functions 98.03 %, lines 97.44 % (the baseline was 94.47, 84.47, 98.01, 97.42). Every full-coverage gate held, `src/modules/pay/domain` at 100 %. Only this report followed. |
| Contract (`pnpm test:contract`) | 64 files, 154 tests passed; `contract:generate` unchanged after the last change |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly, `contract:generate` | Clean |
| End to end | Not run on this machine (the API image cannot be built here: the sandbox cannot reach the Alpine package mirror, as in B12 continued 7 to 11). CI's fresh-clone job runs `test:e2e` and `test:smoke`; its run is named in the closing message. |

## Deferred

- **B12 continued 13** (A-431): the public API.
- BL-135, BL-136 as before; a past day's stock report (A-411, A-418).
- B09r; B13 (BL-134 stands).

## Questions for the owner

- A-406 (still open): is a report export bulk above 100 rows (as built) or above 1,000?
- A-413 (still open): mortality per 1,000 head-days, or a percentage of the head?
- A-429: should a Cashier reading a payment see who asked for its reversal and the request's summary (as built, per CR-067), or only that one waits?
- A-430: should a reversal or a check's resolution lapse after a time (an expiry on its policy), so a forgotten one reads `EXPIRED`?

## Notes for the frontend track

- **2.59.0:** `Payment.pendingApproval` and `ReconciliationBreak.pendingApproval` are always sent; null means nothing waits. Show "waits for approval" with `summary`, `requestedBy.displayName`, `requestedAt`, and "an Owner or a Manager who did not ask" from `waitsOn.roleCodes` (an empty list: nobody else at the branch can decide it yet). Link `approvalRequestId` only for a user holding `iam.approval.read`; others get 403. `status` `EXPIRED` cannot arise for these two kinds today (A-430) but is handled by the read. A payment shows its own reversal before a check's resolution, and a check its own resolution before its payment's reversal.

## CI

Before this report, the push run on `dfdda3c` (the last code and docs commit; no pull request yet, so no pull_request run existed for it) was **46679257136, push, success**. A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request merges only when each one is green.

## Next session

B12 continued 13 (`b12c13-public-api`, from `main`), exactly as `docs/prompts/session-openers.md` carries it:

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c12-pay-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the API requirement block of docs/SRS.md (FR-API-007 to FR-API-013; nothing else from the SRS),
docs/data-model/api.md and the `iam.api_credential` table in docs/data-model/iam.md, the API and IAM cards in
docs/MODULE_BOUNDARIES.md, ADR-0014, ADR-0016, ADR-0023, ADR-0026 and ADR-0035, and section 4 of
docs/security/THREAT_MODEL.md (cases 5, 9 and 76, and the rows 77 to 82 this phase may add). Grep the contract for the
planned `api` operations and the `apiKey` security scheme. Use docs/prompts/module-build-prompt.md as the recipe. Load
hakorem-module, hakorem-migration, hakorem-endpoint, hakorem-security-review, hakorem-tests and hakorem-seed.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 13 only, on branch b12c13-public-api (IAM, PAY and every module outside CAP, CST, RPT and
API are shared: additive only; ask the parent session first before changing an existing function):
1. API: integrations and their keys (FR-API-007): a key shown once and stored hashed, scoped to named permissions,
   revocable and rotated, rate-limited per key (failing closed), never in a log line, audit row, outbox payload or
   trace; a key with too wide a scope refused; every use authorised in the handler as any caller is.
2. API: outbound webhooks (FR-API-008 to FR-API-010): signed payloads with a timestamp, replay-safe for the receiver,
   written to the outbox in the business transaction and delivered by the worker with exponential backoff and a dead
   letter; an endpoint URL that is not HTTPS or resolves to a private, loopback or link-local address refused at save
   and at send.
3. API: the accounting export (FR-API-012), if the context carries it to its gate.
Every new abuse path gets a threat model row from 77 and reaches the daily exception report, each with its two tests.
Extend the seed with an API client that has no usable secret; never seed a password, token or key.
Stop at the gate and write docs/sessions/B12c13-public-api.md.
```
