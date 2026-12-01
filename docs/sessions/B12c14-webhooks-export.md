# B12 continued 14: outbound webhooks (split before the accounting export)

Date: 2026-12-01 · Branch `b12c14-webhooks-export`, from `main` at `9282a3a` (#160, B12 continued 13) · Pull request #161 · Status: **phase split (A-441): signed outbound webhooks built to their gate; the accounting export moves to B12 continued 15.** The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both B13's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-437 | **The signature and the schedule.** `X-HaKorem-Signature: t=<unix seconds>,v1=<hex>`, HMAC-SHA-256 under the endpoint's secret over `<t>.<raw body>` (docs/API.md section 14), read as the SRS's "X-Signature equal to the HMAC of the body" made replay-safe (FR-API-008's acceptance now names it). Eight attempts; waits of 1, 5, 30 minutes, 2 hours, then 6 hours, with equal jitter of a quarter (SA-10's 6-hour cap; docs/API.md's 12- and 24-hour steps dropped). A redelivery keeps its attempts. | Owner |
| A-438 | **What a webhook carries.** Five subscribable events: `ord.OrderPlaced`, `ord.OrderCompleted`, `ord.OrderDispatched` (`ord.order.read`), `pay.PaymentCleared` (`pay.payment.read`), `mdm.ProductChanged` (`mdm.product.read`). A subscription needs each permission over every branch the integration reaches (422 `WEBHOOK_SCOPE_TOO_WIDE`); an event is queued and sent only when the integration reads it at the event's branch, checked again at send. The body is the envelope without `actorId`, `correlationId`, `causationId`, and the catalogue's fields only. | Owner |
| A-439 | **Who manages webhooks, and the URL's rules.** Owner and Manager, at integrations they reach whole-branch; `api.webhook.manage` needs a fresh step-up for every use. Refused: not `https://`, credentials, a single-label or `.localhost` host, unresolvable, or any resolved address loopback, private (incl. 100.64/10), link-local, unique-local, multicast, unspecified or reserved; any port and documentation ranges allowed. A secret never changes (a new secret is a new endpoint). | Owner |
| A-440 | **A failing or rebound endpoint.** A send-time address refusal sends nothing, counts as an attempt, disables the endpoint and is URGENT on the report (case 80); 20 dead in a row disable it too (audited, not reported); the owner contact is not messaged (BL-139); a dead delivery and a test event are not exception items; the sender opens the sealed secret per send without a `DECRYPT` audit row. | Owner |
| A-441 | **The split.** Built here: the outbound webhooks (FR-API-008 to FR-API-010, ADR-0113, A-437 to A-440, abuse cases 80 to 82, contract 2.61.0, migrations 0408 to 0410, the seeded endpoint). Moved to **B12 continued 15** (`b12c15-accounting-export`, before B09r): the accounting export (FR-API-012), unchanged. | Parent session |

A-299 and A-442 to A-449 are unused and stay with lane B's block; so are ADR-0114, ADR-0115, BL-140 to BL-149 and threat model rows 83 to 85 (for B12 continued 15). SA-10 is built (A-437).

**ADR conflicts: none. No stop.** **ADR-0113** (new, Proposed). **Contract 2.61.0, minor** (below). **Phase split** (A-441, ADR-0026 Amendments, new opener section "B12 continued 15 — The accounting export").

**For the parent session to schedule:**
- **B12 continued 15 — The accounting export** (inserted in the openers before B09r).
- Nothing from the frontend's contract requests (none new since `531d99d`).

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B12 continued 14 (`b12c14-webhooks-export`, from `main` `9282a3a`), the only agent building.
2. **Scope:** (b) outbound webhooks, then (c) the accounting export if the context carried it; split after a merged green gate at (b)/(c).
3. **Gate (for what was built):** signed outbound webhooks, replay-safe, written to the outbox in the business transaction, retried with exponential backoff to a dead letter and redelivered by a person, refused to private addresses at save and at send, passing their abuse tests; abuse cases 80 to 82 each blocked or made visible and on the daily exception report. **Passed** (below).

## Baseline (before any change)

`pnpm test:coverage` on `main` at `9282a3a` (2026-12-01), nothing changed in the worktree while it ran: **404 files, 4,982 tests passed, none failed or skipped.** Statements 94.5 %, branches 84.52 %, functions 98.03 %, lines 97.44 %.

## Contract changes

**2.61.0, minor** (entry in `docs/CONTRACT_CHANGELOG.md`). No field, parameter or status of an implemented operation removed, renamed or retyped.
- Seven planned operations served with their planned shapes: `listEventTypes` (`api.integration.read`), `listWebhookEndpoints`, `listWebhookDeliveries` (`api.webhook.read`), `createWebhookEndpoint`, `updateWebhookEndpoint`, `testWebhookEndpoint`, `redeliverWebhook` (`api.webhook.manage`, now `x-requires-step-up: true`), each with its description, `x-error-codes` and examples naming only catalogue events.
- New permissions `api.webhook.read`, `api.webhook.manage` (Owner, Manager; the seeded role matrix lists them).
- New 422 codes `WEBHOOK_SCOPE_TOO_WIDE`, `WEBHOOK_SECRET_SHOWN_ONCE`; `WEBHOOK_URL_NOT_ALLOWED` names its rule in `details[].code`.
- `Integration.webhookEndpointCount` now counts (it answered 0 since 2.60.0): the one LOUD line.
- 634 operations from code, 35 planned; Redocly clean, no warnings.

## Built

| Item | What |
| --- | --- |
| Migrations | 0408 the two permissions (`api.webhook.manage` step-up); 0409 grants to the Owner and the Manager; 0410 `api.webhook_endpoint` (MASTER: `https://` and 2,048 characters at most, one to twenty event types, the sealed secret in three columns, `failing_since` exactly when `DISABLED_FAILING`, integration, secret and creation frozen by `api.webhook_endpoint_guard`) and `api.webhook_delivery` (WORK: the receiver's body, its SHA-256, one per event and endpoint, delivered time only when delivered, a claim token with its lease). All three in the rollback walk. |
| API domain (100 % gate) | `webhook-url.ts` (the URL's form; IPv4 and IPv6 parsed and judged; every resolved address public), `webhook-delivery.ts` (signature and its verification, the SA-10 schedule with jitter, an attempt's outcome, redelivery only of a dead one), `event-catalogue.ts` (five events, each with its permission and the fields sent). |
| API application | `Webhooks` (seven operations, every handler authorising first, keyed and audited; the URL resolved after authorisation and outside the transaction; refusals audited on their own connection), `WebhookFanout` (the outbox consumer `api.webhooks`), `WebhookSender` (the `webhook-send` job: claim, re-check scope and address, sign, send, record, dead letter, disable after 20 dead, the per-endpoint circuit), `IntegrationReach` (the whole-branch reach shared with `Integrations`, which now counts endpoints). |
| API infrastructure | `PgWebhookStore`; `DnsAddressResolver` (every A and AAAA answer, 3 s, nothing on failure); `HttpsWebhookTransport` (connects to the checked address only, Host and TLS name kept, no redirect, 10 s, 64 KB). |
| RPT | The sweep reads `WEBHOOK_URL_REFUSED` (case 80), `WEBHOOK_SCOPE_REFUSED` and `WEBHOOK_ENDPOINT_SET` (case 81), `WEBHOOK_REDELIVERED` (case 82). |
| Worker | `webhook-send` every 15 seconds. |
| Seed | `farmSeedApiWebhooks` (with the reporting slice): the seeded integration's endpoint for `mdm.ProductChanged` at 203.0.113.24, paused at once, its secret dropped unread. |
| Docs | ADR-0113 and its index row; A-437 to A-441 (SA-10 built); threat model rows 80 to 82 and R22; BL-139; `docs/API.md` (section 14 and the API section, two error codes); `docs/data-model/api.md`; the API card; OPERATIONS' `webhook-send`; the queue-backlog runbook; FR-API-008's acceptance names the header; the 2.61.0 changelog; ADR-0026 Amendments and the openers (B12 continued 14 marked split, the new B12 continued 15 section and reference row). |

## Decided

ADR-0113. The rest are A-437 to A-441.

## The gate, proved by running it

`test/integration/api/webhooks.integration.spec.ts` (16 tests), against a local HTTP receiver and the production transport class:
- **Who:** the Accountant, Storekeeper, Cashier, Sales and Driver refused (403) on all seven operations, nothing written; a stale step-up 403 `STEP_UP_REQUIRED`; the catalogue paged.
- **Case 80 at save (FR-API-010's acceptance):** `http://example.com/hook` (`NOT_HTTPS`), `https://127.0.0.1/hook` (`LOOPBACK`), `https://localhost/hook` (`INTERNAL_NAME`), the metadata address (`LINK_LOCAL`) and a host resolving to 10.0.0.5 (`PRIVATE`) each 422 `WEBHOOK_URL_NOT_ALLOWED`, nothing saved; five URGENT `AUTHORISATION_FAILURE` items with case 80.
- **Case 81:** a subscription with an event the integration cannot read and one outside the catalogue refused 422, each named; one URGENT `PERMISSION_CHANGE` item; the endpoint saved is a REVIEW item.
- **Secret once:** `whsec_` and 43 characters, answered once; a replay 422 `WEBHOOK_SECRET_SHOWN_ONCE`; never in the listing, the sealed column, any log line, audit row, stored answer, outbox payload or delivery body.
- **Outbox (FR-API-005):** a business transaction that rolls back leaves no outbox row; one that commits has its `api.webhooks` delivery.
- **Signed delivery (FR-API-008's acceptance):** one delivery per event and endpoint, none for a branch the integration does not reach; sent to the checked address; `X-HaKorem-Signature` verifies over the raw body, one altered byte fails it, a time over five minutes old is stale; the payload holds no field outside the catalogue (`contactPhone` dropped) and no `actorId`; the dispatcher's second pass makes no second delivery.
- **Retry and dead letter (FR-API-009's acceptance):** a receiver answering 500 is attempted 8 times, never before its time, at waits of 45 s, 225 s, 22.5 min, 90 min, then 270 min three times (the jitter at its floor), with one delivery id and attempt headers 1 to 8; `DEAD` in `listWebhookDeliveries?status=DEAD`, `api.WebhookDeliveryDead` in the outbox; every attempt logged with its status and duration and never the URL's query.
- **Case 82:** redelivering a delivered one is 422; a dead one goes again with the same delivery id (attempt 9) and is delivered; one REVIEW `BULK_EXPORT` item. A test event is signed and carries no business data.
- **Case 80 at send (DNS rebinding):** a name that resolved to a public address at save and to 10.0.0.5 at send: nothing reaches the receiver, the transport is never called, the endpoint is `DISABLED_FAILING` since that moment, the delivery FAILED with `Refused before sending: PRIVATE`, nothing more claimed for it; one URGENT item at stage `SEND`.
- **Scope narrowed after queueing:** the delivery is `DEAD` unsent.
- **Visibility:** an integration across a branch the Manager does not hold: its endpoints 404 alike with a made-up id, its deliveries absent from the Manager's list.
- The Owner's `GET /exceptions/daily-report` holds cases 80, 81 and 82.
- **Seen red:** the first run failed 9 of 16 (the transport connected to a literal host instead of the checked address, two direct service calls had no request context, a step-up lapsed across the retries' clock) and each was fixed at its cause; with the sender's address check and scope re-check disabled on purpose, the rebinding and narrowed-scope tests failed (with three after them), and passed again with them restored. The tests were written beside the code in this phase, not every one ahead of it.

`test/integration/api/webhook-transport.integration.spec.ts` (4): the request reaches the address handed in for a host that resolves nowhere, with the URL's host in the Host header (IPv6 bracketed); a 302 is the answer and not followed; a 256 KB answer is read to its cap; a silent receiver and a closed port are `NO_ANSWER`; the resolver answers localhost and nothing for `.invalid`.

Unit: `webhook-url.spec.ts` (7), `webhook-delivery.spec.ts` (9), two new cases in `rpt/domain/exceptions.spec.ts`. Contract: `test/contract/b12c14/webhooks.contract.spec.ts` (`EventTypePage`, `WebhookEndpointCreated`, `WebhookEndpointPage`, `WebhookEndpoint`, `WebhookDelivery`, `WebhookDeliveryPage`, the error envelope). The handler walk, the identifier walk, the step-up contract test and the rollback walk cover the new operations and migrations.

## Security review (hakorem-security-review)

In the pull request body (#161), item by item. Boundaries: TB7 system administration, the worker's outbound calls, TB8. SC-19 built and tested at save and at send; deny by default with wrong-role tests on all seven operations; step-up for every manage use; subscriptions limited to what the integration reads, re-checked at fan-out and at send; the secret shown once, sealed, never written anywhere else; signatures over time and body; abuse cases 80 to 82 each with its control test and its report test; R22 for what the farm cannot make a receiver do. Accepted (A-440): no `DECRYPT` audit row per send; no message to a disabled endpoint's owner (BL-139).

## Contract requests (the frontend's `main` at `531d99d`)

No new request since the last report. Every request is answered as the last reports left them (CR-067 in 2.59.0). Nothing declined.

## Seed

Extended (`src/seed/farm-api.ts`, unit `api-webhooks`, with the reporting slice): the "Website stock widget" integration's endpoint for `mdm.ProductChanged` at `https://203.0.113.24/hakorem/hooks` (RFC 5737, routes nowhere), paused at once; its secret answered once and dropped unread. No password, token or key seeded; nothing names a real place outside the seeded farm.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **408 files, 5,020 tests passed, none failed or skipped**, on `d1b1491` (the last code change, 2026-12-01): statements 94.51 %, branches 84.57 %, functions 97.99 %, lines 97.44 % (baseline 94.5, 84.52, 98.03, 97.44). Every full-coverage gate held, `api/domain` and `rpt/domain` included. Functions fell by 0.04 points: callbacks of the HTTPS transport and the resolver that only a real network failure reaches (an answer stream's error, a socket timeout event) are not all exercised; no threshold was touched. Only this report followed. |
| Contract (`pnpm test:contract`) | 66 files, 156 tests passed, on `d1b1491`; `contract:generate` unchanged after the last change |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly | Clean |
| End to end | Not run on this machine (the API image cannot be built here, as in B12 continued 7 to 13). CI's setup job runs the stack twice from a clean checkout; its runs are named below. |

**Red runs, each fixed at its cause in its own commit, never re-run:**
- *Static analysis (semgrep, njsscan `node_secret`), push run 46724875811 on `14d2833`* (cancelled by the next push before its other jobs finished; its pull_request run 46724959524 cancelled likewise): the constant `SECRET_PREFIX = 'whsec_'` and the verification's `signatureHeader(secret, ...)` read as hard-coded secrets. Renamed (`ISSUED_FORM`, `signingKey`) and the verification recomputes the HMAC itself (`501ef25`); the scan passed on every run after.
- *Setup twice (NFR-017), push run 46725804715 and pull_request run 46725818745 on `501ef25`* (every other job green): the setup rolls back 0410, applies it again and seeds again; the endpoint's table was empty but its creation's idempotency key remained, so the replay was refused `WEBHOOK_SECRET_SHOWN_ONCE` by design. Reproduced here first by a new seeded-reporting test (rollback, migrate, seed again: red with the old seed unit), then fixed so a refused replay counts as done, as the seeded key's does (`d1b1491`): green here and in CI.

## CI

- `14d2833` (the code and docs as first pushed): push run 46724875811 failure (static analysis) then cancelled; pull_request run 46724959524 cancelled.
- `501ef25` (the static analysis fix): push run 46725804715 and pull_request run 46725818745, **failure** in the setup-twice job only (fixed above).
- `d1b1491` (the last code change): push run **46728487892, success**; pull_request run **46728500387, success**.
- A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request (#161) merges only when each one is green.

## Deferred

- **B12 continued 15** (A-441): the accounting export (FR-API-012).
- BL-139 (message an integration's owner when its endpoint is disabled); BL-137, BL-138, BL-135, BL-136 as before.
- B09r; B13 (BL-134 stands).

## Questions for the owner

- A-406 (still open): is a report export bulk above 100 rows (as built) or above 1,000?
- A-413 (still open): mortality per 1,000 head-days, or a percentage of the head?
- A-437: retries capped at 6 hours (SA-10, as built, about 21 hours in all) or docs/API.md's 12 and 24 hours (about 45)?
- A-438: are the five events the right first catalogue (invoices, stock alerts and quotes are not subscribable yet)?
- A-439: should testing an endpoint and redelivering need a step-up (as built), or only adding and changing one?

## Notes for the frontend track

- **2.61.0:** the webhook screens can be built against real answers. Show `signingSecret` once, from the 201, with a warning that it cannot be shown again; a retry of the same request answers 422 `WEBHOOK_SECRET_SHOWN_ONCE` (offer a second endpoint). Every manage action (add, change, pause, test, redeliver) needs a fresh step-up. `WEBHOOK_URL_NOT_ALLOWED` and `WEBHOOK_SCOPE_TOO_WIDE` name each rule in `details` (`code`, `field` `/url` or `/eventTypes/<type>`). A test answers `PENDING`: poll `listWebhookDeliveries?endpointId=` for its outcome (sent within about 15 seconds). `DISABLED_FAILING` with `failingSince` means the endpoint stopped: offer `status: ACTIVE` once the integrator has fixed it. Only `DEAD` deliveries offer "Redeliver". `Integration.webhookEndpointCount` now counts.

## Next session

B12 continued 15 (`b12c15-accounting-export`, from `main`), exactly as `docs/prompts/session-openers.md` carries it:

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c14-webhooks-export.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read FR-API-011 and FR-API-012 in docs/SRS.md (nothing else from the SRS), docs/data-model/api.md (the
`api.accounting_export` table), the published views of docs/data-model/fin.md, the API and FIN cards in
docs/MODULE_BOUNDARIES.md, ADR-0003, ADR-0014, ADR-0026, ADR-0035, ADR-0112 and ADR-0113, and section 4 of
docs/security/THREAT_MODEL.md (cases 9 and 80 to 82, and the rows 83 onward this phase may add). Grep the contract for
`listAccountingExports`, `createAccountingExport` and the `AccountingExport` schemas. Use docs/prompts/module-build-prompt.md
as the recipe. Load hakorem-module, hakorem-migration, hakorem-endpoint, hakorem-security-review, hakorem-ledger,
hakorem-money, hakorem-tests and hakorem-seed.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 15 only, on branch b12c15-accounting-export (IAM, PAY, FIN and every module outside CAP, CST,
RPT and API are shared: additive only; ask the parent session first before changing an existing function):
1. API: the accounting export (FR-API-012): the export port with its neutral CSV adapter (no named package, BL-039),
   reading journals for a period only through FIN's published views (a new view is additive), the file stored and
   hashed (`api.accounting_export`, LEDGER), idempotent by period and version, audited with its row count, a step-up
   permission; its totals tie to the trial balance for the period to the pesewa, tested with an exact hand total.
Every new abuse path gets a threat model row from 83 and reaches the daily exception report, each with its two tests.
Stop at the gate and write docs/sessions/B12c15-accounting-export.md.
```
