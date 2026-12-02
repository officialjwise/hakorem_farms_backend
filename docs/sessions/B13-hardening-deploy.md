# B13: hardening, the repository part (split after the owner's security decisions)

Date: 2026-12-02 · Branch `b13-hardening-deploy`, from `main` at `4c2c094` (#162, B12 continued 15) · Pull request #163 · Status: **gate of (a) passed; phase split (A-449).** (b) to (d) move to **B13 continued** (`b13c-hardening-ops`). The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both now B13 deploy's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-445 | **B13 splits in two, B09r moves after it (the owner's decisions 1 and 2, recorded, not guessed).** B13 is the repository part; **B13 deploy** (`b13d-deploy`) takes provisioning, ZAP on staging, the smoke suite with its real sandbox payment by webhook, the hand-paid card cases, the restore drill on the real server, the live k6 figures, the UAT run, the live key, the release sign-off and branch protection. B09r runs after B13 deploy, once a real settlement and the bank's export exist. | Owner (decided) |
| A-446 | **How a price lookup is scoped.** A lookup answers only on a channel the caller sells on at the request's branch, judged by the channel's own selling permission (`POS` `pos.sale.create`; `WHOLESALE`, `ONLINE` `ord.order.create`; `QUOTE` `quo.quote.create`), a grant of the whole branch or of any place in it; refused (403, audited, cases 8 and 84), never answered with fewer lists. A contract list only on a lookup naming that customer. The Accountant, who sells nothing, is refused on every channel. | Owner |
| A-447 | **Investor sessions already open.** A session counts as having passed a second factor when it carries `steppedUpAt`; an investor session without it (opened by password before the decision) authenticates nothing. A wrong code is exactly the staff path (audited, five tries per challenge); not an exception item, as a staff one is not. | Owner |
| A-448 | **The portal's own host.** The portal serves its files on its own host and calls the API at its own `/v1`, proxied by Caddy; the API takes only investor sessions there and none elsewhere; `INVESTOR_PORTAL_HOST` required in staging and production; the repository's Caddyfile writes no access log until BL-134. | Owner |
| A-449 | **B13 splits after (a).** (b) the abuse-case sweep, (c) local performance and smoke, (d) operations move unchanged to B13 continued, before B13 deploy. | Parent session |

A-299 is still unused and stays with lane B's block; so are ADR-0116 to ADR-0124, BL-141 to BL-159 and threat model rows 85 to 95.

**ADR conflicts: none. No stop.** The owner's decision 3 changes ADR-0036 decision 6 (lookups without scope): recorded as **ADR-0115** (Accepted, the owner's decision), which amends it; ADR-0036 carries a pointer. **Contract 2.63.0, minor** (below). **Split after (a)** (A-449).

**For the parent session to schedule:** nothing new from the frontend (its `main` is still at `531d99d`; no new contract request). B13 continued is next.

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B13, the repository part (`b13-hardening-deploy`, from `main` `4c2c094`), the only agent building; the owner's decisions of 2026-12-02 recorded first.
2. **Scope:** (a) the owner's security decisions (R16 scoping, the investor's second factor, the portal's own host and cookie), then (b) the abuse-case sweep, (c) local k6, smoke and ZAP, (d) operations, splitting at the first that would not reach a merged green gate.
3. **Gate (as split):** (a) built test-first and proved: a wrong-role test for each list kind, a test that nothing sellable changes, a refused lookup audited and on the daily exception report; an investor without a factor reaches no portal read, one with a factor signs in, a wrong code refused and counted as a staff login's; neither session's cookie sent to, or accepted by, the other's host. **Passed** (below).

## Baseline (before any change)

`pnpm test:coverage` on `main` at `4c2c094` (2026-12-02), nothing changed in the worktree while it ran: **411 files, 5,046 tests passed, none failed or skipped.** Statements 94.52 %, branches 84.59 %, functions 98.01 %, lines 97.45 %.

## The owner's decisions of 2026-12-02, recorded first (commit `1dc6f6e`)

ADR-0026 Amendments; the openers file (B13 rewritten as the repository part, the new **B13 deploy** section with its gate written from the original B13 gate, B09r moved after it with its text and reference row changed: "before B13 at the latest" no longer holds); the reference table and order; the threat model's R16 row; A-385's row; A-445. A-406, A-413 and A-437 stay open, as built.

## Contract changes

**2.63.0, minor** (entry in `docs/CONTRACT_CHANGELOG.md`). No field, parameter, status or schema removed, renamed or retyped; no operation added; no migration. Three behaviours change, LOUD:
- `resolvePrices`: 403 `FORBIDDEN` on a channel the caller does not sell on at the branch. **What changed for whom:** the Cashier is refused `WHOLESALE`, `ONLINE` and `QUOTE`; Sales is refused `POS`; the Accountant every channel; anyone at a branch where they hold no selling grant. The Owner and the Manager are unchanged; selling operations answer exactly as before.
- `loginInvestor`: never `AUTHENTICATED` by password; `TOTP_ENROLMENT_REQUIRED` at the first login, `TOTP_REQUIRED` after; an investor session without a second factor is 401.
- With `INVESTOR_PORTAL_HOST` set: `loginInvestor` only on the portal's host, `loginStaff` and `loginCustomer` never there (401 `UNAUTHENTICATED`, newly listed in their `x-error-codes`); sessions accepted only on their own surface's host.
- 636 operations from code, 33 planned; Redocly clean, no warnings.

## Built

| Item | What |
| --- | --- |
| MDM (shared; the owner's decision) | `domain/pricing/lookup-scope.ts` (under the pricing gate): the selling permission per channel and the branch rule. `PricingService.resolve` refuses outside it; `resolveIn` unchanged. |
| IAM (lane A's; additive, and the owner's decisions) | `Authoriser.refused` (a refusal decided by the caller, audited as `authorise`'s); the investor realm needs TOTP at login and a session without a second factor authenticates nothing; `domain/surface.ts` (full-coverage gate): which host takes which realm; the guard and the refresh read only the host's realms; the three logins refused on the other surface's host. |
| Platform | `INVESTOR_PORTAL_HOST` (validated host name, required by the API in staging and production). |
| RPT | The sweep's `AUTHORISATION_FAILURE` for `mdm.price.resolve` carries abuse cases 8 and 84, the channel and the missing selling permission. |
| Infra | `infra/caddy/Caddyfile` (new in the repository): the API, the investor portal's own host with the API proxied at `/v1`, the console and the shop; no access log until BL-134. |
| Docs | ADR-0115 and its index row; ADR-0036's pointer; threat model row 84, TB6, R16 closed; A-445 to A-449, A-385 closed; `docs/API.md` (the portal's host, the investor's factor); `docs/OPERATIONS.md` (the setting); `docs/DEPLOYMENT.md` (the Caddyfile in force, DNS rows `investors` and `investors.staging`); ADR-0026 Amendments; the openers file (B13 continued inserted). |

## Decided

ADR-0115 (the owner's three decisions and how each is built). The readings are A-446 to A-448.

## The gate of (a), proved by running it

- `test/integration/mdm/price-lookup-scope.integration.spec.ts` (10 tests, seeded farm): the Cashier prices `POS` from BASE (1,900 pesewas a kg) and a contract customer's list only when naming them (CATERERS-2026, 1,700), and is refused `WHOLESALE` (with and without a tier or contract customer), `ONLINE` and `QUOTE`, each refusal audited with the channel and the missing permission; a Cashier at the test branch is refused at Dodowa (`OUT_OF_SCOPE`); Sales prices `WHOLESALE` from the channel list, the tier list and the contract list, `ONLINE` and `QUOTE`, and is refused `POS` and, at the test branch, Dodowa; the Accountant is refused on all four channels; the Owner and the Manager answered on all four; **nothing sellable changes**: `resolveIn`, the selling modules' door, answers six channel and customer cases exactly as the Manager's lookup, field for field; **case 84 on `GET /exceptions/daily-report`**: five `AUTHORISATION_FAILURE` items for the Cashier with abuse cases [8, 84], the actor and the channel, and the Accountant's four. **Seen red:** without the change, 5 of the 10 failed (every refusal let through); restored, 10 passed.
- `test/integration/iam/investor-second-factor.integration.spec.ts` (5 tests, the seeded portal investors): a correct password answers `TOTP_ENROLMENT_REQUIRED` with no cookie and no session, and all five portal reads answer 401 without a session or with the challenge; a live investor session without a second factor is refused on every read; enrolment at the first login completes it and the portal reads; later logins ask for the code; a wrong code is `TOTP_INVALID`, audited `LOGIN_FAILED` (realm INVESTOR), and the challenge is spent after the same tries as an Accountant's (equal sequences of answers and audit counts). **Seen red:** before the change all 5 failed: three on the behaviour (the password alone answered `AUTHENTICATED`) and two on a wrong clock call in the spec, fixed in the spec.
- `test/integration/iam/investor-portal-host.integration.spec.ts` (7 tests, `INVESTOR_PORTAL_HOST` set): each session accepted on its own host; the investor's cookie refused on the API host (also asked by name and at `/investor/me`), the staff cookie on the portal's (also at a staff operation and asked by name); each refresh only on its host, and a jar holding both gets only the host's realm; each login refused on the other's host before any password, no cookie set; the investor's cookies `__Host-hk_i_at` and `__Host-hk_i_rt`, Secure, HttpOnly, SameSite=Strict, Path=/, no Domain (so a browser never sends them to the API host); the Caddyfile serves the portal with `/v1` proxied to the API, the API host serving no portal file, and no cookie rewritten. **Seen red:** without the guard's and refresh's change, 5 of the 7 failed (the Caddyfile check also failed on its first run, for the test's own reason: it matched the file's comments; fixed in the spec).
- Unit: `lookup-scope.spec.ts` (3), `surface.spec.ts` (5), two new cases in `exceptions.spec.ts`, one in `app-config.spec.ts`.
- Tests changed for the new rules (no assertion weakened): the B4 pricing gate prices `POS` as the seeded Cashier (Sales may no longer look up the till's prices); the branch-list test asks Kasoa's own cashier; every test that signed an investor in by password now enrols first (`enrolAndLogin`); the realm test enrols its investor.

The tests were written ahead of the code for the integration specs (each run red first, as above); the unit specs were written beside the code.

## Security review (hakorem-security-review)

In the pull request body, item by item (SC-01 to SC-24). Boundaries: TB2, TB6, TB7. Findings: R16 and A-385 fixed (closed); `mdm.price_list.read` still reads every list for its holders (accepted, outside the lookup); BL-134 deferred with no access log written meanwhile. New abuse case 84 with its two tests.

**For the frontend track:** I did not open frontend source (CLAUDE.md), so I cannot say whether a screen relies on the wider lookup. Any screen that asks `resolvePrices` for a channel its user does not sell on (a till asking `WHOLESALE`, an order screen used by a Cashier, any Accountant screen) now gets 403; the till's `POS`, the order and quote screens' own channels are unaffected for their users.

## Contract requests (the frontend's `main` at `531d99d`)

No new request since the last report. Every request is answered as the last reports left them (CR-067 in 2.59.0). Nothing declined.

## Seed

Not extended: nothing here needs new seed data. The two seeded portal investors now enrol an authenticator at their first login, like the seeded Owner, Manager and Accountant. No password, token or key seeded.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **416 files, 5,078 tests passed, none failed or skipped**, on `a2626b0` (the last code change, 2026-12-02): statements 94.53 %, branches 84.64 %, functions 98 %, lines 97.45 % (baseline 94.52, 84.59, 98.01, 97.45). Every full-coverage gate held, `mdm/domain/pricing`, `rpt/domain` and the new `iam/domain/surface.ts` included; no threshold touched. The first whole run, on `cdf4669`, was red on one gate: `src/modules/rpt/domain/**` branches 99.91 % (the sweep's new `sellingPermission ?? null` had no case where it is absent); fixed by asserting that case in `a2626b0`, then the whole suite was run again (the figures above). Only this report followed. |
| Contract (`pnpm test:contract`) | 67 files, 157 tests passed, on `b0c3678`; `contract:generate` unchanged after the last change |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly | Clean |
| End to end | Not run on this machine (the API image cannot be built here, as in B12 continued 7 to 15). CI's setup job runs the stack twice from a clean checkout; its runs are named below. |

The Caddyfile could not be checked with `caddy validate` here: pulling the Caddy image was refused by Docker Hub's rate limit (429). B13 continued (BL-134) or B13 deploy validates it with the image.

## CI

- `cdf4669` (every feature commit, before the gate fix): push run **46847162520, failure**: the job "unit and integration with the coverage gate (NFR-015)" failed on the same `rpt/domain` branch gate the local whole run found (above). Never re-run; fixed by `a2626b0`.
- `a2626b0` (the gate fix, the last code change): its push and pull_request runs (the pull request #163 was opened on it) were superseded by this report's push; their results are named in the closing message only if they finished.
- `main` did not move while the merge slot was held (still `4c2c094`): no rebase, no renumbering (no migration in this phase), the contract's 2.63.0 sits directly on 2.62.0.
- A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request merges only when each one is green.

## Deferred

- To B13 continued: (b) the abuse-case sweep and its index; (c) k6, the smoke suite and ZAP against the local stack; (d) runbooks, data migration with a dry run, retention and data-subject requests, the local restore drill, BL-134 (the Caddy access log, filtered, and Sentry filtering), the purge step for logs from before B12g's fix, the release checklist with the owner's review order, the branch protection steps.
- To B13 deploy: provisioning (the `investors` DNS records included), ZAP on staging, the live webhook payment, the hand-paid card cases, the real restore drill, the live k6 figures, UAT, the live key, the sign-off, branch protection.
- B09r after B13 deploy. BL-140, BL-139, BL-137, BL-138, BL-135, BL-136 as before.

## Questions for the owner

- A-446: should the Accountant still look prices up (built: refused, since the role sells nothing; the price lists stay readable)?
- A-448: the portal's host name (built and documented as `investors.hakoremfarms.com`; the owner names it at provisioning).
- A-406 (still open): is a report export bulk above 100 rows (as built) or above 1,000?
- A-413 (still open): mortality per 1,000 head-days, or a percentage of the head?
- A-437 (still open): webhook retries stop after 6 hours, as built.

## Notes for the frontend track

- **2.63.0, the price lookup:** ask `resolvePrices` only for the channel the signed-in person sells on (the till `POS`; orders `WHOLESALE` or `ONLINE`; quotes `QUOTE`). A 403 there means "you do not sell on this channel here": hide the price rather than retry.
- **2.63.0, investors:** the portal's login must handle `TOTP_ENROLMENT_REQUIRED` (show the QR from `startTotpEnrolment`, confirm with `confirmTotpEnrolment`, show the recovery codes once) and `TOTP_REQUIRED` (`verifyTotp`), as the console does for the Owner. A 401 on a portal read with an old session: sign in again.
- **The portal's own host:** the portal is served from its own host and calls `/v1/...` at its own origin (no separate API host); its cookies never reach the console's API host. Locally, with `INVESTOR_PORTAL_HOST` unset, nothing changes.

## Next session

B13 continued (`b13c-hardening-ops`, from `main`), exactly as `docs/prompts/session-openers.md` carries it.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13-hardening-deploy.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read the non-functional requirements table in docs/SHARED_BRIEF.md,
docs/security/THREAT_MODEL.md sections 4 and 5, docs/OPERATIONS.md, docs/DEPLOYMENT.md, docs/TEST_STRATEGY.md,
ADR-0025, ADR-0115 and docs/security/COMPLIANCE.md. Do not read any other document unless this phase needs it.
Load hakorem-security-review, hakorem-tests, hakorem-runbook and hakorem-release as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued only: nothing here calls a real server, DNS, Paystack's live API or a live key.
(b) The abuse-case sweep: every abuse case of the threat model (1 to 84, and any you add) with two tests, one that the
    control blocks it or makes it visible and one that the attempt appears on GET /exceptions/daily-report under the
    kind the threat model names, with the actor, amount, subject document and its case number in abuseCases (a case
    blocked but absent from the report is a failing test; a case stated "prevented, never reported" keeps that
    statement, tested). Most exist already: build an index (the case, then its two test files) in docs/TEST_STRATEGY.md
    or the threat model, and add only the missing ones.
(c) Performance and smoke, locally: k6 scripts for every target in the non-functional table run against the local
    Compose stack, the figures recorded in docs/OPERATIONS.md marked "local, not the live server"; the smoke suite
    under 60 seconds against the local stack, ready to point at staging; a ZAP baseline against the local stack if the
    image can be pulled, otherwise the exact command for B13 deploy.
(d) Operations: one runbook per failure mode; data migration with a dry-run mode; retention jobs and data-subject
    requests, as ADR-0026 proposes; the restore drill against local Docker with the time taken; BL-134 (the Caddy
    access log, which infra/caddy/Caddyfile does not write yet, and Sentry filtering of customer tokens and API keys,
    in the repository's config, tested where it can be); a runbook step for B13 deploy to purge or restrict logs and
    traces from before B12g's token fix and revoke the links they name; the release checklist and the owner's release
    review (what to review, in what order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch.
Split at the first of (b) to (d) your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c-hardening-ops.md, and merge into main when every run on the pull request
is green.
```
