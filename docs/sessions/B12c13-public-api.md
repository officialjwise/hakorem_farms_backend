# B12 continued 13: integrations and their API keys (split before the webhooks and the export)

Date: 2026-12-01 · Branch `b12c13-public-api`, from `main` at `bf9eb4d` (#159, B12 continued 12) · Status: **phase split (A-436): integrations and their API keys built to their gate; outbound webhooks and the accounting export move to B12 continued 14.** The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both B13's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-432 | **An integration's scope names its whole branches.** Additive in 2.60.0: optional `branchIds` on `IntegrationCreate` and `IntegrationUpdate`, required `branchIds` on `Integration`. Each branch must be one where the maker manages integrations whole-branch (403 otherwise); left out on creation, every branch where the maker does. A reader sees, and a manager changes, only an integration whose every branch they hold the permission at (404 alike otherwise). | Owner |
| A-433 | **A key's life and limit, a replay of its issue, and step-up.** Expiry within a year (a year when not asked); 1 to 600 calls a minute; the secret is answered once and stored nowhere, so a replay of `createApiCredential` or `rotateApiCredential` is 422 `API_KEY_SHOWN_ONCE`. Both manage permissions (`api.integration.manage`, `iam.api_credential.manage`) need a fresh step-up for every use, revoking and suspending included (the step-up contract test ties step-up to the permission; the conservative side). | Owner |
| A-434 | **Which operations take a key.** Every staff operation whose handler checks one fixed permission (`acceptsApiKey`), as B1's contract lists `apiKey`; never an own-account operation, a policy-decided approval (`approveRequest` and `rejectRequest` no longer list `apiKey`), a login step, or the 20 routes B1 left without it (the counter's device operations, the file store, supplier payout details, `updateSetting`), which now say so in code (`refusesApiKey`). The generator fails if a fragment and its route disagree. | Owner |
| A-435 | **What a key may never be given.** A second-factor role; any step-up permission; any permission of IAM, AUD, API, CAP or POS; anything the maker does not hold whole-branch at each branch named (422 `INTEGRATION_SCOPE_TOO_WIDE`, every rule named, audited and on the report). Only a read-only integration role is seeded. | Owner |
| A-436 | **The split.** Built here: integrations and their keys (FR-API-007, ADR-0112, A-432 to A-435, abuse cases 77 to 79, contract 2.60.0, migrations 0405 to 0407, the seeded API client). Moved to **B12 continued 14** (`b12c14-webhooks-export`, before B09r): signed outbound webhooks (FR-API-008 to FR-API-010) and the accounting export (FR-API-012), split between them. Refusals are audited at most once a minute per key and reason; a key of no known prefix leaves a log line naming the prefix and no audit row (BL-138). | Parent session |

A-299 and A-437 to A-449 are unused and stay with lane B's block; so are ADR-0113 to ADR-0115, BL-139 to BL-149 and threat model rows 80 to 85 (kept for B12 continued 14). A-084 (bearer keys answered 401) is closed.

**ADR conflicts: none. No stop.** **ADR-0112** (new, Proposed): an integration's key is an `API_KEY` principal scoped by role grants, shown once, kept as its SHA-256, limited per key failing closed, and taken where the contract lists `apiKey`. **Contract 2.60.0, minor** (below). **Phase split** (A-436, ADR-0026 Amendments, new opener section "B12 continued 14").

**For the parent session to schedule:**
- **B12 continued 14 — Outbound webhooks and the accounting export** (inserted in the openers before B09r).
- Nothing from the frontend's contract requests (none new since `531d99d`).

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B12 continued 13 (`b12c13-public-api`, from `main` `bf9eb4d`), the only agent building.
2. **Scope:** the opener's three parts in order, splitting after a merged green gate at the first boundary this context would not reach: (a) integrations and their keys built here; (b) webhooks and (c) the export to B12 continued 14.
3. **Gate (for what was built):** keys hashed, scoped, revocable, rotated, rate-limited per key failing closed and never in a log line, audit row, stored answer or the outbox; a key with too wide a scope refused; every use authorised in the handler; abuse cases 77 to 79 each blocked or made visible and on the daily exception report; the seeded farm holds an API client with no usable secret. **Passed** (below).

## Baseline (before any change)

`pnpm test:coverage` on `main` at `bf9eb4d` (2026-12-01), nothing changed in the worktree while it ran: **401 files, 4,949 tests passed, none failed or skipped.** Statements 94.49 %, branches 84.51 %, functions 98.03 %, lines 97.44 %.

## Contract changes

**2.60.0, minor** (entry in `docs/CONTRACT_CHANGELOG.md`). No field, parameter or status of an implemented operation removed, renamed or retyped.
- Ten planned operations served: `listIntegrations`, `createIntegration`, `getIntegration`, `updateIntegration`, `suspendIntegration`, `resumeIntegration`, `listApiCredentials`, `createApiCredential`, `rotateApiCredential`, `revokeApiCredential`, each with its description, `x-error-codes` and examples. `suspendIntegration`, `resumeIntegration` and `revokeApiCredential` now carry `x-requires-step-up: true` (A-433).
- `Integration.branchIds` (required) and optional `branchIds` on `IntegrationCreate` and `IntegrationUpdate` (A-432).
- New 422 codes: `INTEGRATION_SCOPE_TOO_WIDE`, `INTEGRATION_NAME_TAKEN`, `API_CREDENTIAL_INVALID`, `API_CREDENTIAL_ENDED`, `API_KEY_SHOWN_ONCE`.
- `apiKey` is accepted wherever listed; `approveRequest` and `rejectRequest` no longer list it (they never accepted one).
- 627 operations from code, 42 planned; Redocly clean, no warnings.

## Built

| Item | What |
| --- | --- |
| Migrations | 0405 `iam.api_credential` (MASTER; SHA-256 only; prefix form; 1 to 600 a minute; end and expiry only sooner; rotation link once; `API_KEY` principals only) and the four permissions (both manage permissions step-up); 0406 grants them to the Owner and the Manager; 0407 schema `api` and `api.integration` (MASTER; one principal each, never changed). All three are in the rollback walk. |
| IAM (additive) | `domain/integration-scope.ts` (the scope rules, the key form, a key's refusal, rotation's end; 100 % gate); `ApiCredentials` (principal, scope, keys, authentication, refusal audit) and `PgApiCredentialStore`, exported through `index.ts` with `RoleAdmin` for the seed; the guard authenticates a bearer key, limits it per key (60 s window, failing closed), and takes it only where `acceptsApiKey` allows; `Authoriser`'s refusal audit carries `actorKind`. |
| Platform (additive) | `acceptsApiKey` and `refusesApiKey` in `operation.ts`; the log scrubber redacts a key's secret inside any string, keeping its prefix. |
| API module (new) | `api.module.ts`, `Integrations` (ten operations, every handler authorising first, keyed and audited), `PgIntegrationStore`, `domain/integration.ts` (100 % gate), the controller, schemas and fragments. |
| RPT | The sweep reads the six new audit actions (cases 77 to 79), and a policy refusal of a key as cases 8 and 79. |
| Contract tooling | `code-document.ts` fails when a fragment's `apiKey` and its route disagree; the 20 routes B1 left without it carry `refusesApiKey: true` (POS, DOC, PUR, AUD controllers: one additive flag each, no behaviour changed for any session). |
| Seed | `farm-api.ts` (with the reporting slice): role `INTEGRATION_CATALOGUE` (stock and product reads) and the integration "Website stock widget", made by the Owner through the services, with one key issued and revoked at once, its secret dropped unread. |
| Docs | ADR-0112 and its index row; A-432 to A-436 (A-084 closed); threat model rows 77 to 79 and R21; BL-137, BL-138; `docs/API.md` (3.8, the integrations section, five error codes); `docs/data-model/iam.md` and `api.md`; the IAM and API cards; the 2.60.0 changelog; ADR-0026 Amendments, the openers (B12 continued 13 marked split, new B12 continued 14 section and reference row). |

New permissions (generated into the contract's seeded roles): `iam.api_credential.read`, `iam.api_credential.manage`, `api.integration.read`, `api.integration.manage` for OWNER and MANAGER.

## Decided

ADR-0112. The rest are A-432 to A-436.

## The gate, proved by running it

`test/integration/api/api-keys.integration.spec.ts` (14 tests):
- **Who:** every role but the Owner and the Manager refused (403) on all ten operations, nothing written; a stale step-up refused (`STEP_UP_REQUIRED`).
- **Case 78, a scope too wide:** administration permissions, an Owner role (`TOTP_ROLE`) and a permission the Manager does not hold (`NOT_HELD_BY_MAKER`, its field named) each refused 422, a branch the Manager does not manage 403, no integration or principal written; the three refusals on the report as `PERMISSION_CHANGE` `API_SCOPE_REFUSED`, URGENT, case 78; every key issued and every scope set on it as REVIEW items.
- **Shown once, kept as its hash:** the key matches `hk_live_<8>.<43>`; the stored hash equals its SHA-256; a replay is 422 `API_KEY_SHOWN_ONCE`; the listing never holds the secret; no log line, audit row, idempotency row or outbox payload holds any secret issued in the file.
- **Used as any caller:** a key scoped to `inv.stock.read` reads stock at its branch (200) and is refused `POST /orders` (403, FR-API-007's acceptance), products, another branch's stock and the integrations (403); `lastUsedAt` set; each refusal on the report with cases 8 and 79.
- **Case 79:** a key on `getCurrentSession` 403, on the report as `API_KEY_NOT_ACCEPTED`; a key limited to 3 a minute answers 429 with `Retry-After` on the 4th and 5th call while another key of the same integration still works; one `API_KEY_RATE_LIMITED` item.
- **Case 77:** a wrong secret on a real prefix, an unknown prefix and a malformed key all 401 `UNAUTHENTICATED`; one URGENT `API_KEY_REFUSED` item (the unknown prefix leaves none).
- **Suspension, rotation, revocation:** a suspended integration's key 401 and no key issued for it (422), suspending twice 422, resumed it works; a rotated key's successor works at once and the old one until 24 hours later, then 401; rotating twice 422; a revoked key 401 at once.
- **Visibility:** an integration across two branches is 404 to the Manager of one, alike with a made-up id, and absent from the list; once narrowed to that branch it is visible.
- The Owner's `GET /exceptions/daily-report` holds cases 77, 78 and 79.
- **Seen red:** every test failed before the code it covers (the first runs answered 500 until the version bump on updates was in place, and 400 where a body was missing); with `acceptsApiKey`'s refusal disabled in the guard, the case 79 test failed.

Unit: `src/modules/iam/domain/integration-scope.spec.ts` (12), `src/modules/api/domain/integration.spec.ts` (2), new cases in `src/modules/rpt/domain/exceptions.spec.ts` and `src/platform/logging/log-scrubber.spec.ts`. Contract: `test/contract/b12c13/integrations.contract.spec.ts` (`Integration`, `IntegrationPage`, `ApiCredentialSecret`, `ApiCredential`, `ApiCredentialPage`); the drift test now probes `listWebhookEndpoints` as the planned duplicate. The handler walk, the identifier walk and the step-up contract test cover the ten operations.

**Not tested here:** the per-key limiter failing closed with Redis down: the guard calls the shared `RateLimiter` with `failClosed` true, whose UNAVAILABLE answer (503) is the path the auth and checkout groups already take; no test stops Redis under this file.

## Security review (hakorem-security-review)

Also in the pull request body. Boundaries crossed: TB7 system administration (integrations and keys), integrations calling the API, TB8 the database. SECURE_CODING_STANDARDS.md run item by item:
- **Identity and keys:** 256 random bits after the prefix, shown once, stored as SHA-256, compared in constant time; every refusal 401 alike; expiry, revocation, rotation's grace and suspension each end a key; its end only comes sooner (database guard).
- **Authorisation:** deny by default; every handler calls the policy engine; a key binds an `API_KEY` actor with no realm, session or step-up; scope limited when given (A-435), never more than the maker holds; integrations and keys visible only at branches held in full; both manage permissions need step-up.
- **Input:** zod at the boundary, unknown fields refused; parameterised SQL only, no dynamic SQL.
- **Logging and errors:** `Authorization` redacted by name; a key's secret inside any string redacted to its prefix; audit rows carry the prefix and the credential id; the stored answer of an issue holds no secret; errors carry only the correlation id.
- **Rate limiting:** per key, failing closed; the console's per-person limit does not apply to keys.
- **Database:** both tables MASTER, grants by class, no DELETE, no DDL for `hk_app`; cross-schema keys only to `iam.principal`.
- **Secure defaults:** the permissions were granted to no role in 0405 and granted in 0406; only a read-only integration role is seeded; the seeded key is revoked and its secret never kept.
- **Not applicable, with reason:** payments and inbound webhooks (none touched), outbound webhooks (B12 continued 14), uploads (none), exports (none built), cookies and CSRF (a key carries neither; cookie sessions unchanged).
- **Abuse cases:** 77, 78 and 79 added, each with its control test and its report test; R21 in the residual register; BL-138 for unknown-prefix scans.

## Contract requests (the frontend's `main` at `531d99d`)

No new request since the last report. Every request is answered as the last reports left them (CR-067 in 2.59.0). Nothing declined.

## Seed

Extended (`src/seed/farm-api.ts`, with the reporting slice that `pnpm db:seed` always adds): an integration role reading stock and products, the "Website stock widget" integration and one key issued and revoked at once, its secret never read or kept. No password, token or key seeded; nothing names a real place outside the seeded farm.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **404 files, 4,981 tests passed, none failed or skipped**, on `87f470e` (2026-12-01): statements 94.5 %, branches 84.53 %, functions 98.03 %, lines 97.45 % (baseline 94.49, 84.51, 98.03, 97.44). Every full-coverage gate held, the two new ones included (`iam/domain/integration-scope.ts`, `api/domain`). After it, three fixes from CI (below) changed one unit spec's values, the API seed unit, the seeded reporting spec (one test added) and one constant's name; the whole suite was run once more after the last of them, on `b2a26d9`: **404 files, 4,982 tests passed, none failed or skipped**; statements 94.5 %, branches 84.52 %, functions 98.03 %, lines 97.44 %, every full-coverage gate held. Only this report followed. |
| Contract (`pnpm test:contract`) | 65 files, 155 tests passed; `contract:generate` unchanged after the last change |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly, `contract:generate` | Clean |
| Secret scan | gitleaks v8.28.0 over the branch's whole history (867 commits), as CI runs it: no leaks |
| End to end | Not run on this machine (the API image cannot be built here: the sandbox cannot reach the Alpine package mirror, as in B12 continued 7 to 12; a local `pnpm run setup` stops at its database step on this machine's older compose volume). CI's fresh-clone job runs the setup twice; its run is named below. |

**Three red jobs, each fixed at its cause in its own commit, never re-run:** two on push run 46698413881 (head `87f470e`) and one on push run 46703845808 and pull_request run 46703870514 (head `882ae2a`):
- *Secret scan (SEC-034):* gitleaks flagged `hk_live_AbCd1234`, an invented eight-character key prefix in `src/modules/rpt/domain/exceptions.spec.ts`, four times (`generic-api-key`). The spec now uses a low-entropy prefix and the committed literal is allowlisted by its exact value, as A-077's reviewed examples are (a rewrite of the branch's history needs a force push, which this session may not make). Proved by the same scan over the whole history: clean.
- *Setup twice (NFR-017):* the second `pnpm run setup` failed in the `api-integrations` seed unit with `API_KEY_SHOWN_ONCE`: the replay of the seeded key's issue is refused by design. Each step of the unit now stands on its own (a key is issued only when the integration holds none, and a replayed issue counts as done). The seeded reporting test, which runs every seed unit twice, passed before the fix too, so the CI failure was not reproduced here (this machine cannot run the compose setup); the fix removes the one call in the unit that refuses a replay; CI's setup job passed on `882ae2a` and after (push run 46703845808).
- *Static analysis (semgrep, njsscan `node_api_key`), on `882ae2a`:* the log scrubber's pattern constant, named `API_KEY` and replaced by a template string, read as a hard-coded key. Renamed `INTEGRATION_KEY_FORM` (`b2a26d9`); the scan passed on the next runs.

## Deferred

- **B12 continued 14** (A-436): outbound webhooks and the accounting export.
- BL-137 (an integration that writes orders), BL-138 (unknown-prefix scans by address); BL-135, BL-136 as before.
- B09r; B13 (BL-134 stands).

## Questions for the owner

- A-406 (still open): is a report export bulk above 100 rows (as built) or above 1,000?
- A-413 (still open): mortality per 1,000 head-days, or a percentage of the head?
- A-433: should revoking a key and suspending an integration need a step-up (as built), or none, so an emergency stop needs no code?
- A-435: is any integration ever to reach the counter (POS) or investor figures (CAP)? Both are refused as built.

## Notes for the frontend track

- **2.60.0:** the integrations screens can be built against real answers. Show a key's `secret` once, from the 201 or 200 answer, with a warning that it cannot be shown again; a retry of the same request answers 422 `API_KEY_SHOWN_ONCE` (offer rotate or revoke). Every manage action needs a fresh step-up. `Integration.branchIds` names the branches; `INTEGRATION_SCOPE_TOO_WIDE` lists each broken rule in `details` (`code`, and `field` `/roleIds/<role code>/<permission>`). `revokedAt` in the future means a rotated key still in its 24-hour grace.

## CI

- `87f470e` (the code and docs as first pushed): push run 46698413881, **failure** (secret scan and setup twice, fixed above; every test job green).
- `882ae2a` (the two fixes): push run 46703845808 and pull_request run 46703870514, **failure** in the static analysis step only (fixed above; setup and every test job green).
- `b2a26d9` (the last code change): push run **46706001575, success**; pull_request run **46706012706, success**.
- A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request (#160) merges only when each one is green.

## Next session

B12 continued 14 (`b12c14-webhooks-export`, from `main`), exactly as `docs/prompts/session-openers.md` carries it:

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c13-public-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read the API requirement block of docs/SRS.md (FR-API-008 to FR-API-013; nothing else from the SRS),
docs/data-model/api.md, the API card in docs/MODULE_BOUNDARIES.md, ADR-0010, ADR-0014, ADR-0023, ADR-0026, ADR-0035
and ADR-0112, and section 4 of docs/security/THREAT_MODEL.md (cases 5, 9 and 76 to 79, and the rows 80 onward this
phase may add). Grep the contract for the planned webhook and accounting export operations. Use
docs/prompts/module-build-prompt.md as the recipe. Load hakorem-module, hakorem-migration, hakorem-endpoint,
hakorem-security-review, hakorem-ledger, hakorem-tests and hakorem-seed.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 14 only, on branch b12c14-webhooks-export (IAM, PAY, FIN and every module outside CAP, CST,
RPT and API are shared: additive only; ask the parent session first before changing an existing function):
1. API: outbound webhooks (FR-API-008 to FR-API-010): an integration's endpoints subscribed to event types, signed
   payloads with a timestamp (HMAC-SHA-256 over the raw body with the endpoint's secret, encrypted at rest and never
   logged), replay-safe for the receiver, written to the outbox in the business transaction and delivered by the
   worker with exponential backoff and a dead letter, redelivered by a person; an endpoint URL that is not HTTPS or
   resolves to a private, loopback or link-local address refused at save and at send (DNS rebinding); a payload
   carries only what the integration's scope may read.
2. API: the accounting export (FR-API-012), if the context carries it to its gate.
Every new abuse path gets a threat model row from 80 and reaches the daily exception report, each with its two tests.
No live third party: tests use a local receiver.
Stop at the gate and write docs/sessions/B12c14-webhooks-export.md.
```
