# B13 continued: the abuse-case sweep (split after (b))

Date: 2026-12-02 · Branch `b13c-hardening-ops`, from `main` at `8644bcf` (#163, B13) · Status: **gate of (b) passed; phase split (A-453).** (c) and (d) move to **B13 continued 2** (`b13c2-hardening-ops`). The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both now B13 deploy's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-450 | **Where the abuse-case tests live.** In the integration layer (the whole application in process on real PostgreSQL, the attempt through the real HTTP API, the outbox drained to the exception projector alone, the sweep run, the report read as the Owner), not as `test/e2e/security/` files against a Compose stack this machine cannot build; they run on every pull request. | Owner |
| A-451 | **An online sale, processing or dispatch of held stock is prevented, never reported** (case 23): refused before anything is written, and indistinguishable from an ordinary unavailable item at a checkout. Case 23 is reported where the hold cannot refuse: an offline sale (`HOLD_CONFLICT`). | Owner |
| A-452 | **An item names the maker, not the approver whose decision published it** (adjustments, manual reversals, stock take variances, supplier credit notes and invoices on a variance, customer credit notes), through new optional event fields; the quote decided from a staff address keeps the salesperson as actor, the staff member in its details. | Owner |
| A-453 | **B13 continued splits after (b).** (c) and (d), with the Caddy check in CI, move unchanged to B13 continued 2, before B13 decisions. | Parent session |
| A-454 | **The Caddy configuration validated by hand** with the official 2.8.4 release binary (checksum verified, kept outside the repository): "Valid configuration", nothing to fix. | Owner |

Also recorded, as the owner's decisions of 2026-12-02 relayed by the parent session (commit `1448bca`): A-445 to A-449 and ADR-0115 approved; A-406 (an export's bulk by its content), A-413 (mortality as a percentage of opening plus added head, head-days beside it) and A-437 (webhook retries for up to 24 hours, then failed, reported, resendable by hand) decided, to be built in the new **B13 decisions** (`b13e-owner-decisions`), inserted before B13 deploy; decision 5 (the Caddy file validated before B13 deploy) done by hand here (A-454), its CI check B13 continued 2's. The owner's **decision 6** of the same day, raised by the frontend's F10s (commit `400c698`, A-455): the three public API manage permissions (`api.integration.manage`, `iam.api_credential.manage`, `api.webhook.manage`) narrow to the Owner only and the Manager loses them; not built here, it is B13 decisions' fourth item. Its known consequence, written into that section for the ADR-0112 amendment: revoking a leaked key is under `iam.api_credential.manage`, so the Manager can no longer revoke one, as decided.

ADR-0116 to ADR-0124 are unused (the Caddy CI check's ADR is B13 continued 2's); BL-141 to BL-159 unused; threat model rows 85 to 95 unused: the sweep found no new abuse path, only attempts the report missed or named too thinly.

**ADR conflicts: none. No stop.** **Contract unchanged (2.63.0):** no shape, field, status or operation changed; the daily exception report's items now carry more case numbers and a subject document where they had none, within the shapes already published. **Split after (b)** (A-453).

**For the parent session to schedule:** nothing new from the frontend (its `main` is still at `531d99d`; no new contract request). Next: B13 continued 2, then B13 decisions, then B13 deploy.

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B13 continued (`b13c-hardening-ops`, from `main` `8644bcf`), the only agent building.
2. **Scope:** (b) the abuse-case sweep, (c) local k6, smoke and ZAP, (d) operations, splitting at the first that would not reach a merged green gate.
3. **Gate (as split):** every abuse case 1 to 84 with two tests, one that the control blocks it or makes it visible and one that the attempt is on `GET /exceptions/daily-report` under its kind with the actor, amount, subject document and case number (a case "prevented, never reported" keeps that statement, tested), indexed. **Passed** (below).

## Baseline (before any change)

`pnpm test:coverage` on `main` at `8644bcf`, nothing changed in the worktree while it ran: **416 files, 5,078 tests passed, none failed or skipped.** Statements 94.53 %, branches 84.65 %, functions 98.01 %, lines 97.46 %.

## Built: the abuse-case sweep

- `test/support/daily-report.ts`: `dailyReport` (drains the outbox to the exception projector alone, sweeps the day, reads the report as the Owner), `reported` (one item of the kind with the case, actor, amount and subject, failing with what the kind did hold), `eachEventReported` (every message of an event type a spec's attempts published, on its own day's report), `dailyReportBody` (with the count lines).
- A report test beside the control test in 55 specs, each run red where the report fell short. The index (case, control test, report test) is `docs/TEST_STRATEGY.md` section 12; the threat model's section 4 notes the sweep.
- **Attempts blocked but absent, or present without the detail to act on, fixed at the cause** (each seen red first in its report test, then fixed in its own commit):

| Cases | What was missing | Fix |
| --- | --- | --- |
| 5 | A refused webhook named no document | Its `pay.webhook_event` row as `WEBHOOK_EVENT` |
| 7, 21, 22 | An adjustment, reversal or stock take posted on approval named the approver | INV's posting event carries `requestedBy` (new optional field); RPT names it |
| 21 | A movement other than an adjustment reversed by hand (a receipt) never reached the report | Every INV posting event reversed by hand with its reason is `STOCK_ADJUSTMENT`, cases 7 and 21 |
| 20, 25 | A transfer's shortfall and a temperature excursion named no person; the shortfall no value | Migration **0415**: `inv.pub_stock_exception` gains `raised_by` and `held_value_pesewas` (in the rollback walk) |
| 8 | An investor's probe of another investor's document left no trace (404 as for a made-up id) | CAP audits the probe, still answering 404; the item names the document, for the investor books' readers only |
| 23, 24 | A till's sale of a held or promised animal carried case 11 alone | The till's finding names 23 or 24 as INV's queue does |
| 12, 31, 56 | A credit note issued on approval named the approver | `bil.CreditNoteIssued` carries `createdBy` |
| 15 | A ledger drift named no document | The first unbalanced journal entry |
| 16 | A refused self-grant was case 8 alone | A refused `iam.grant.manage` or `iam.role.manage` is also 16 |
| 19 | A receipt naming no order had no value | `inv.GoodsReceiptPosted` carries `totalValuePesewas` |
| 28 | A supplier credit note and an invoice on a variance named the approver | PUR's events carry `requestedBy` and `createdBy` |
| 33 | A break resolution named no document | The `BREAK_RESOLUTION` |
| 57 to 63 | A refused delivery report and a message about no order named no document | The logged report; the message itself |
| 76 | A report export and a refused report ask were cases 9 and 8 alone | Also 76 |

- **Prevented, never reported, each with its test:** 38 (till invoice), 52 (driver's offline queue), 74 (the checkout holding setting), 75 (no token in a log or span), and the online refusal of held stock (A-451). A cold room with no reading in a day stays undetected (BL-132, as before).
- Cases 77 to 84 kept their B12 continued 13 to 15 and B13 report tests; 27 and 73 theirs.

## The owner's decision 5: Caddy validated

Docker Hub was not tried again (B13's 429); `public.ecr.aws/docker/library/caddy:2.8.4` was refused by this machine's proxy at its blob host. The release binary from GitHub was used: `caddy_2.8.4_linux_amd64.tar.gz`, SHA-512 matching `caddy_2.8.4_checksums.txt`, unpacked outside the repository. Command, with `/etc/caddy/upstream.caddy` pointed at a scratch file holding `reverse_proxy api-green:3000`:

```bash
ACME_EMAIL=ops@example.test DOMAIN_APEX=example.test DOMAIN_API=api.example.test DOMAIN_APP=app.example.test \
DOMAIN_INVESTORS=investors.example.test PUBLIC_API_URL=https://api.example.test \
PUBLIC_MEDIA_BASE_URL=https://media.example.test caddy validate --config Caddyfile --adapter caddyfile
```

Result: **Valid configuration** (v2.8.4); `caddy fmt --diff` changed nothing. Nothing to fix. The same check in CI, pinned and under an ADR, is B13 continued 2's.

## Security review (hakorem-security-review)

In the pull request body. Boundaries: TB2, TB5, TB6, TB7, TB8. No new abuse path; the findings are detections the report lacked, fixed above. No secret, token or personal data in any test, item or log line (the receipt token test asserts the item never carries it).

## Contract requests (the frontend's `main` at `531d99d`)

No new request since the last report. Every request is answered as the last reports left them. Nothing declined.

## Seed

Not extended: the sweep adds no data the seeded farm needs. The seed's exception day already holds an item of every kind.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **416 files, 5,171 tests passed, none failed or skipped** (93 more than the baseline), after the last code change (`58877da`). Statements 94.53 %, branches 84.68 %, functions 98.00 %, lines 97.46 %; every coverage gate held. Functions read 98.00 % against the baseline's 98.01 % with 4 more functions covered and 5 more in all; the same code on `main` measured 98.00 % and 98.01 % in two runs (B13's and this baseline), so one function's coverage varies between runs. |
| Contract (`pnpm test:contract`) | **67 files, 157 tests passed**; `pnpm contract:generate` leaves `contract/openapi.yaml` unchanged (2.63.0) |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck | Clean |
| End to end | Not run on this machine (the API image cannot be built here); CI's setup job runs it |

## Two report tests the whole suite found fragile

Each whole-suite run is recorded; neither failure was retried.

1. The first run after the last sweep change failed one test (5,170 of 5,171 passed): IAM's report test took the first case-16 refusal by the Manager and expected `SELF_GRANT`, but the Manager is refused twice that day (`ROLE_EXCEEDS_GRANTER` for the Owner role, then `SELF_GRANT`) and the report does not fix the order between them. Fixed in the test, each refusal picked by its reason and both asserted (commit `8d3ffee`).
2. The second run, started at 22:42 Accra, failed one other test (5,170 of 5,171): POS's offline-conflicts report test did not find the goat sold twice, because the spec's clock ran past midnight and the attempt was on the previous day's report. Reproduced red with the clock forced to 22:30 Accra, then fixed in the helper (commit `58877da`): without a `date`, `dailyReport` reads every business day up to the clock's on which an event or audit row was recorded or dated. All 53 report specs (813 tests) pass at real time and forced to 22:30.

The whole suite was then run once more (the figure above).

## CI

A report cannot name the runs of the commit that adds it. Every run on the final head, push and pull_request, is named in the session's closing message to the parent session, and the pull request merges only when each one is green.

## Deferred

- To **B13 continued 2**: (c) k6, the smoke suite and ZAP against the local stack; (d) runbooks, data migration with a dry run, retention and data-subject requests, the local restore drill, BL-134, the purge step, the release checklist and review order, branch protection; the Caddy check in CI.
- To **B13 decisions**: the owner's decisions 2 to 4 and 6 (A-406, A-413, A-437, A-455; decision 6's changelog entry LOUD).
- To B13 deploy and B09r as before.

## Questions for the owner

- A-451: should a staff member's refused online sale or dispatch of held stock be listed on the report too (built: prevented, not listed)?
- A-452: a quote decided from a staff address names the quote's salesperson; should it name the matched staff member instead?
- A-455: decision 6 names the three manage permissions; should the Manager keep the three read permissions (recorded: kept until you say)?

## Next session

B13 continued 2 (`b13c2-hardening-ops`, from `main`), exactly as `docs/prompts/session-openers.md` carries it.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c-hardening-ops.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read the non-functional requirements table in docs/SHARED_BRIEF.md, docs/OPERATIONS.md,
docs/DEPLOYMENT.md, docs/TEST_STRATEGY.md sections 3.5 and 13, ADR-0025, A-454 and docs/security/COMPLIANCE.md. Do not
read any other document unless this phase needs it. Load hakorem-tests, hakorem-runbook, hakorem-release,
hakorem-security-review and hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 2 only: nothing here calls a real server, DNS, Paystack's live API or a live key.
(c) Performance and smoke, locally: k6 scripts for every target in the non-functional table run against the local
    Compose stack, the figures recorded in docs/OPERATIONS.md marked "local, not the live server"; the smoke suite
    under 60 seconds against the local stack, ready to point at staging; a ZAP baseline against the local stack if the
    image can be pulled, otherwise the exact command for B13 deploy.
(d) Operations: one runbook per failure mode; data migration with a dry-run mode; retention jobs and data-subject
    requests, as ADR-0026 proposes; the restore drill against local Docker with the time taken; BL-134 (the Caddy
    access log, which infra/caddy/Caddyfile does not write yet, and Sentry filtering of customer tokens and API keys,
    in the repository's config, tested where it can be); a runbook step for B13 deploy to purge or restrict logs and
    traces from before B12g's token fix and revoke the links they name; the release checklist and the owner's release
    review (what to review, in what order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch;
    caddy validate on infra/caddy/Caddyfile in CI with a Caddy pinned by exact version and checksum (the owner's
    decision 5 of 2026-12-02; A-454 records the route that worked here), under an ADR, inside the shard time limits.
Split at the first of (c) and (d) your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c2-hardening-ops.md, and merge into main when every run on the pull request
is green.
```
