# B12g: the frontend's F10p follow-ups: a bad-debt write-off approved by the Owner or the Manager, and the card customer's return (CR-065)

Dates: 2026-11-25 (built) and 2026-12-01 (resumed after the weekly usage limit: the log fix checked against the parent session's conditions, the whole suite, the pull request and the merge) · Branch `b12g-f10p-bad-debt-card-return`, from `main` at `840a578` (#151, B12 continued 6) · Status: **gate passed locally; the pull request merges only when every run on its head is green (named in the closing message to the parent session).**

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both B13's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-402 | **The owner's decision of 2026-11-25, recorded verbatim:** "Bad-debt write-off: allow a partial write-off of any amount up to what is owed, not only the whole balance. Every write-off needs a reason and approval by an Owner or Manager who did not raise it, and the remaining balance stays owed and keeps ageing. Test a partial write-off and that the maker can't approve it." As built: (a) migration 0379 grants the Manager `whl.bad_debt.approve` only; the Manager never asks (403), so a Manager-maker cannot arise. (b) A Manager may approve an Owner's ask as well as an Accountant's; the Owner who asked is refused `MAKER_CANNOT_CHECK`. (c) Step-up and the nil threshold stay. (d) "Keeps ageing" is what main already does: the rest stays outstanding, aged by the original due date, moving bucket by the application clock; nothing new is stored. Amends A-321 (b) and ADR-0090's approver. | Owner (decided); (a) to (d) the owner |
| A-403 | **The parent session's decision on CR-065 (2026-11-25).** (1) The return route carries no token; (2) the 503 names the order. As built: (a) the address is `RECEIPT_LINK_BASE_URL` + `/checkout/return` (`cardReturnUrl`, `CARD_RETURN_PATH`), one shop address; ProviderPayments unchanged, only PAY's wiring passes it. (b) B09c's `PAYSTACK_CARD_CALLBACK_URL` is withdrawn: set, the API refuses to start, naming its replacement (nothing deployed yet). (c) The values travel in `value` on the details of `placeOrder`'s 503 only (`ErrorWithValues`, ADR-0105); the shared `ErrorDetail` is unchanged, because the owner froze the meat pack label operations byte for byte (2026-11-17) and `ErrorDetail` is in their closure. (d) A replay still 503 names the same order with the token the replay mints, as a replayed 201 does; every token stays valid. (e) SHP raises its own `CardPageUnavailableError` (same status and code) by catching PAY's 503 from `openCardPage`; nothing in PAY changes. (f) Nothing stored or logged with the token. | Parent session (decided); (a) to (f) the owner |
| A-404 | **The request log and traces carry no link token** (abuse case 75; found while testing CR-065; the parent session's leave of 2026-11-25 to change `requestLog`). Since the token routes were built, every API access line wrote the raw path, so the tracking, receipt, quote (and accept and decline) and document links put live customer tokens into the log, and the server span's `url.path` too. As built: a matched route is logged by its template; with no route matched every segment that begins like a farm token (two to eight letters and `_`) or has 20 characters or more becomes `:redacted`; traces redact `url.path`, and an outgoing span's `url.full` is rebuilt without its query. Every other sink checked (below). | Parent session (leave); the owner |

**ADR conflicts: none. No stop.** ADR-0090 gains an Amendments entry for the owner's decision (the approver may be a Manager); every other rule it holds stands. **ADR-0105** (new, Proposed): an error detail may carry a value, on the one operation that needs it. **Contract 2.53.0, minor, LOUD** (below): no field, parameter, status or kind removed, renamed or retyped; no operation added. **Phase not split.**

**For the parent session: none to schedule.** BL-134 (Caddy's access log and Sentry's request address, B13's: neither exists in this repository yet) is parked with its trigger.

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B12g (`b12g-f10p-bad-debt-card-return`, from `main` `840a578`), inserted by the parent session before B12 continued 7; the only agent building.
2. **Scope:** the owner's bad-debt decision (the Manager approves; partial write-off, reason, maker refused, the rest owed and ageing), then CR-065 (the card page's fixed return route with no token; the 503 naming the order placed).
3. **Gate:** as the opener states it. **Passed** (below).

## Baseline (before any change)

`pnpm test:coverage` on `main` at `840a578` (2026-11-25): **383 files, 4,760 tests passed, none failed or skipped.** Statements 94.30 %, branches 84.16 %, functions 97.97 %, lines 97.35 %.

## Contract changes

**2.53.0, minor (LOUD on two behaviours):**
- **LOUD, `writeOffBadDebt`'s approver:** a `BAD_DEBT_WRITE_OFF` approval is decided by an Owner or, new, a Manager who did not ask; the asker is refused `MAKER_CANNOT_CHECK` whatever the role; askers unchanged. The description says a part written off leaves the rest owed and ageing. The seeded role matrix shows the grant.
- **New schemas `ErrorWithValues`, `ErrorBodyWithValues`, `ErrorDetailWithValue`** (ADR-0105): `Error`'s envelope exactly, each detail with an optional `value`; only `placeOrder`'s 503 references them (examples `orderPlaced`, `nothingPlaced`). Every other response keeps `Error`.
- **LOUD, `placeOrder` by card, the 503 with the order placed:** `details` are `ORDER_NO` and `TRACKING_TOKEN`, each in `value` (they were empty); the message says the order is placed. A 503 with nothing placed keeps empty details.
- **`placeOrder`'s description:** Paystack returns the customer to the shop's fixed `/checkout/return`, carrying nothing of the farm's; the shop reads the order with `trackOrder` from the token `placeOrder` answered; another device uses the tracking SMS link. No shape changed.
- 610 operations from code, 59 planned; Redocly clean, no warnings. Entry in `docs/CONTRACT_CHANGELOG.md`.

## Built

| Item | What |
| --- | --- |
| Migration **0379** | `whl.bad_debt.approve` granted to the MANAGER (down takes back the Manager's only); in the rollback walk and the seeded role matrix. |
| WHL | Doc comment; `writeOffBadDebt`'s description. No code path changed: the approver permission is the approval policy's. |
| Configuration | `cardReturnUrl(config)` and `CARD_RETURN_PATH`; `PAYSTACK_CARD_CALLBACK_URL` refused when set. |
| PAY (additive) | Its wiring passes `cardReturnUrl(config)` to `ProviderPayments` in place of the withdrawn variable. Nothing else. |
| SHP | `CardPageUnavailableError`; `Checkouts.place` turns PAY's 503 from `openCardPage` into it with the order's number and the answer's tracking token. |
| Platform | `ErrorDetail.value` (optional, set only by SHP's error); `logging/safe-path.ts` (`redactPath`, `loggedPath`); `requestLog` logs `loggedPath(req)`; tracing's `startIncomingSpanHook` (`url.path`) and `startOutgoingSpanHook` (`url.full`, `outgoingUrl`). |
| Docs | A-402 to A-404; ADR-0105 and its index row; ADR-0090 and ADR-0026 Amendments; SRS FR-WHL-012; `data-model/whl.md`; `docs/API.md` (the envelope, the code catalogue, WHL, the card); OPERATIONS (the return address, the logs); threat model rows 41 and 75; BL-134; the changelog; the openers (B12g inserted, B12 continued 7 reads this report). |

## Decided

ADR-0105 (the value on an error detail, on one operation only). The rest are A-402 to A-404's readings.

## The gate, proved by running it

**WHL, A-402** (`test/integration/whl/bad-debt.integration.spec.ts`, 4 new tests and one rewritten). **Seen red** first: the Manager's approval was 403.
- A Manager approves an Accountant's partial write-off of 12,345 of 50,000: lines exactly Dr 6940 12,345 (no party), Cr 1200 12,345 against the customer; 1200 37,655; BIL outstanding 37,655, written off 12,345, UNPAID; the write-off row names the Accountant and the Manager.
- An Owner approves an Accountant's 1-pesewa write-off: Dr 6940 1, Cr 1200 1; 7,999 owed.
- The Owner who asked: 422 `MAKER_CANNOT_CHECK`; the Accountant (with step-up) 403; Sales, Cashier, Storekeeper 403; nothing moves; then a Manager approves the Owner's 6,000 of 7,000, and another Owner the last 1,000. The Manager, Sales, Cashier and Storekeeper cannot ask (403).
- No reason: 400 `VALIDATION_FAILED` at `/reason`; a blank reason 400; 5,001 of 5,000: 422 `MORE_THAN_OUTSTANDING`; nothing written.
- **The rest stays owed and keeps ageing:** 50,000 due today; 40 days on, 20,000 written off: the ageing as at today is `[current 0, 1-30 0, 31-60 30,000, 61-90 0, 90+ 0, total 30,000, ledger 30,000, not aged 0]`; 25 days on by the application clock: `[0, 0, 0, 30,000, 0, 30,000, 30,000, 0]`; as at the day before the write-off still 50,000 in 31-60; written off again (5,000, an Owner approving): 25,000 in 61-90, 1200 25,000; 25,001 refused `ALLOCATION_EXCEEDS_AVAILABLE`, 25,000 paid exactly: outstanding 0, PART_PAID, the ageing all nil, 1200 nil, 6940 25,000.
- Seeded role matrix: `whl.bad_debt.write_off` OWNER and ACCOUNTANT; `whl.bad_debt.approve` OWNER and MANAGER.

**CR-065, A-403** (`test/integration/pay/card-payments.integration.spec.ts`, 3 new tests; `src/platform/config/app-config.spec.ts`, 2). **Seen red** first (no return address given; empty details).
- Paystack is given exactly `https://shop.hakorem.test/checkout/return`: no query, fragment or user; neither the tracking token, order id, order number, payment id nor checkout id appears in it. `trackOrder` with the answer's token is 200; with Paystack's reference 404.
- Paystack down after placement: 503 `PAYMENT_PROVIDER_UNAVAILABLE` with details `[{ null, ORDER_NO, value: <the order's number> }, { null, TRACKING_TOKEN, value: <token> }]`; the replay with the same key the same; each token tracks the order (200, its number); one order; no idempotency row and no log line holds the token.
- The provider unavailable before placement (the circuit breaker open): 503 with empty details, no order; after the cooldown one success closes the breaker.
- Configuration: `cardReturnUrl` is the base plus `/checkout/return` (trailing slash, path prefix), null unset; `PAYSTACK_CARD_CALLBACK_URL` set is refused.
- Every B09c card test passes unchanged in substance (its return address constant now the fixed route).

**The log fix, A-404, checked on 2026-12-01 against the parent session's six conditions:**
1. **Route template:** `requestLog` logs the router's base joined to `req.route.path` (`/v1/shop/orders/track/:token`). Tested per route.
2. **Unmatched paths:** every segment beginning like a farm token (two to eight letters and `_`, the shape `issueLinkToken` enforces; the prefixes found are `trk_`, `rcp_`, `doc_`, `quo_` and the device credential's `hkdev_`) or of 20 characters or more becomes `:redacted`; short ids and words stay (`/v1/no-such-route`). Unit and integration tested.
3. **Every other sink checked:** the error handler's lines (an error is logged by type, message and stack only, `log-scrubber.ts`; a 4xx is not logged) safe; traces: server `url.path` fixed, outgoing `url.full` fixed (query dropped), `http.route` and span names are templates, `http.target` and `http.url` not written by instrumentation-http 0.300.0; metrics carry no path (HTTP metrics `http.route` only); the rate limiter's key is never logged (its warning names the limiter); the audit trail keeps no path (IP and user agent only); the idempotency row keeps the request's SHA-256 and a 201 without its token. Not yet in this repository: Caddy's access log and Sentry (BL-134, B13).
4. **Real requests per token route** (`test/integration/platform/token-routes-log.integration.spec.ts`, 3 tests): tracking, receipt (a till token and an `rcp_` one), quote, its accept and decline, and document, each with an unknown token of its form and a token refused for its form (2026-12-01), plus a mistyped tracking token and unmatched paths; each still refused (400, 404 or 422) with its correlation id; no log line, no error or fatal line, no span attribute holds any token. A live tracking token through `trackOrder` is checked in `card-payments`. **Made red on purpose** (2026-12-01) by restoring `req.path`: all 3 failed; restored byte for byte.
5. **Nothing but logging changed:** no response, status, header or limit; the whole suite passes with no existing test changed except `card-payments`' own new check.
6. **Recorded:** A-404, threat model row 75 (prevented), BL-134, OPERATIONS section 5, and the finding in the pull request.

## Security review (hakorem-security-review)

Boundaries crossed: TB1 the public storefront (`placeOrder`, the token routes), TB2 back office (the write-off approval), TB5 payment provider (the return address), TB8 the database (one grant). SECURE_CODING_STANDARDS.md run item by item.
- **Authorisation:** the approval stays IAM's `BAD_DEBT_WRITE_OFF` policy with `whl.bad_debt.approve`, now Owner and Manager; the maker never checks (IAM `MAKER_CANNOT_CHECK`, WHL's handler, `ck_bad_debt_write_off_request_checker`, `ck_bad_debt_write_off_checker`, all unchanged); wrong roles tested. A Manager could now approve a friend's write-off asked by an Accountant: the same abuse case 41, still on the exception report as `BAD_DEBT_WRITE_OFF` with maker, checker, reason and amount (row 41 updated).
- **Money:** a remainder is never lost from the ledger: 1200 equals what is outstanding at every step, tested; no payment reaches the part written off (the database refuses it).
- **Tokens:** the tracking token never travels through Paystack (the return address is fixed, tested); Paystack's `reference` is never a key (tested 404); the 503's token goes only to the customer's own request, is not stored or logged (tested).
- **Finding, fixed (abuse case 75):** live customer tokens (tracking, receipt, quote, document links) were written into every API access log line, and the server span, since the token routes were built. Fixed in `5eb5d46`, tests strengthened in `ce5b3a1`. **At deployment:** treat logs and traces already written by any environment that served those routes before this change as holding live tokens (staging only, if it ran them): delete or restrict them and revoke what can be revoked (`revokeReceiptLink`, `revokeQuoteLink`). Caddy's access log and Sentry must filter those URIs when B13 adds them (BL-134).
- **Configuration:** a return address can no longer be set apart from the shop's address; the withdrawn variable fails loudly.
- **Not applicable:** uploads, exports, webhooks, sessions (none touched).

## Contract requests (the frontend's `main` at `953fbc8`)

- **CR-065:** **implemented** in 2.53.0: point 1 as the parent session decided (the route `/checkout/return`, carrying no token; read the order with `trackOrder` from `placeOrder`'s token, which the shop must keep across the visit to Paystack); point 2 (the 503's `details`, `ORDER_NO` and `TRACKING_TOKEN` in `value`).
- **CR-060, CR-061 and CR-062 point 1** stay with B12 continued 7. Every other request is answered as the last reports left them. Nothing declined.

## Seed

Not extended: the Manager's grant comes by migration, which the seed applies; no seeded record changes.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **386 files, 4,777 tests passed, none failed or skipped**, on `ce5b3a1` (2026-12-01) after the last code and spec change: statements 94.31 %, branches 84.17 %, functions 97.97 %, lines 97.35 % (the baseline was 94.30, 84.16, 97.97, 97.35). Every full-coverage gate held. Only this report followed. |
| The whole suite on `5eb5d46` (2026-11-25, before the condition check) | 386 files, 4,777 tests passed; statements 94.31 %, branches 84.17 %, functions 97.97 %, lines 97.35 % |
| Contract (`pnpm test:contract`) | 146 tests, 58 files, passed, on `ce5b3a1`; `contract:generate` unchanged |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly, `contract:generate` | Clean |

## Deferred

- BL-134 (Caddy's access log and Sentry's request address carry no link token; B13).
- B12 continued 7 as its opener states; B09r; B13.

## Questions for the owner

None.

## Notes for the frontend track

- **2.53.0, CR-065:** after Paystack, the customer lands on `/checkout/return` with only Paystack's `reference` and `trxref` (ignore them); keep the `trackingToken` from `placeOrder` in the browser and call `trackOrder` to show whether the card was paid; on another device the tracking SMS link does it. A 503 on `placeOrder` may now name the order: `details[]` with `ORDER_NO` and `TRACKING_TOKEN` in `value` (schema `ErrorWithValues`); with empty `details`, nothing was placed.
- **2.53.0:** a Manager may approve a bad-debt write-off (never one they asked for, and a Manager cannot ask); hide "Approve" from the asker.

## CI

A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request merges only when each one is green.

## Next session

B12 continued 7 (`b12c7-rpt-reports-api`, from `main`), exactly as `docs/prompts/session-openers.md` carries it:

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12g-f10p-bad-debt-card-return.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the RPT and API requirement blocks of docs/SRS.md (nothing else from the SRS),
docs/data-model/rpt.md and api.md, the RPT and API cards in docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0103, ADR-0104
and ADR-0026, and section 4 of docs/security/THREAT_MODEL.md (cases 9 and 73, and the rows 75 to 79 this phase may add).
Use docs/prompts/module-build-prompt.md as the recipe.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 7 only, on branch b12c7-rpt-reports-api, in this order (CAP was finished in B12 continued,
ADR-0101, CST in B12 continued 2, ADR-0102, the daily exception report in B12 continued 3, ADR-0103, the seed and
the exception rules setting in B12 continued 4, ADR-0104, BL-133 in B12 continued 5, and the count of till sales
without a receipt token in B12 continued 6, A-400: never change their answers; a new exception source is a classifier
entry and its test, and a new seeded item goes through farm-rpt.ts):
1. RPT: report definitions and schedules (`rpt.report_definition`, `rpt.report_schedule`, `rpt.report_run`), with the
   reporting facts each report reads (`docs/data-model/rpt.md`) and FR-RPT-010's nightly comparison of their key totals
   (`rpt.ProjectionDriftDetected`). runReport must implement every report code listReportDefinitions lists,
   SALES_SUMMARY and PURCHASES included (CR-018), each matching its contract example's columns; every export audited
   with its row count (a bulk export needs `rpt.report.export.bulk` with step-up and lands on the exception report as
   BULK_EXPORT, which B12 continued 3 already reads from the audit trail). The permissions and their grants exist
   (migrations 0374 and 0375, A-393): decide in the application which reports the Accountant runs (the financial ones).
The owner dashboard was pulled forward to B05x (A-149): keep getOwnerDashboard's shape, add its caching and the
NFR-023 performance budget, move its reads onto the hk_report connection, and remove `alerts` and
`exceptionsToday` from RPT's PENDING_FIGURES (the daily exception report answers them now: B12 continued 3).
The owner, 2026-11-23 (from the frontend's F12 and F10n): build CR-060 to CR-062. Every margin is over the selling
price, (price less cost) over price, and anything over cost is markup and named markup (the owner, 2026-11-23),
CR-060's margin per crate included. Add the egg report codes (CR-060), the VAT return (CR-061, tied to the ledger's tax
accounts to the pesewa), and the statement and exception report exports (CR-062: PROFIT_AND_LOSS, BALANCE_SHEET,
TRIAL_BALANCE and DAILY_EXCEPTIONS, their figures the operations' own; DAILY_EXCEPTIONS carries the report's count
lines as well as its items). Extend farm-rpt.ts with a seeded report run and schedule. Never seed a password, token
or key.
2. API: the public API with keys (hashed, scoped, revocable, rate-limited) and webhooks (signed, replay-safe, retried
   through the outbox).
Stop at the gate and write docs/sessions/B12c7-rpt-reports-api.md.
```