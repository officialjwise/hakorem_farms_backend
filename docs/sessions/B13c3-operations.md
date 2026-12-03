# B13 continued 3: operations (split after the Caddy check, BL-134, the runbooks and the purge step)

Date: 2026-12-03 · Branch `b13c3-operations`, from `main` at `9941e40` (#165, B13 continued 2) · Status: **gate of the first four items passed; phase split (A-463).** The rest of (d) moves unchanged, in the parent session's order, to **B13 continued 4** (`b13c4-operations`), with the frontend's CR-068. The pull request merges only when every run on its head is green; those runs are named in the closing message to the parent session.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What |
| --- | --- |
| A-461 | The proxy's access log: the API, the investor portal and the shop log, the console does not; JSON to standard output; token-like path segments replaced by `safe-path.ts`'s rule, the whole query replaced, every header deleted; Caddy 2.8.4's release archive from GitHub by version and SHA-512 (the A-454 route) |
| A-462 | Sentry's half of BL-134 is a guard: no SDK is in the repository, so a unit check refuses one that arrives without a `beforeSend` through `redactPath` |
| A-463 | B13 continued 3 splits after the Caddy check, BL-134, the runbooks and the purge step; the rest of (d) moves unchanged to B13 continued 4, before B13 decisions |
| A-464 | CR-068 is scheduled into B13 continued 4, not built here |

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Its open items are the hand-paid sandbox card cases and the live card key, both now B13 deploy's. This phase ran alone.

## Baseline (before any change)

`pnpm test:coverage` on `9941e40` (clean `main`): 419 files, **5,184 passed and 1 failed** of 5,185, in 1,083 s; a failed run prints no coverage table. The failure was `test/integration/platform/database-pool.integration.spec.ts`, ADR-0117's JIT test: `canceling statement due to statement timeout`. It passed in B13 continued 2's runs, so it was flaky, and a flaky test is a failing test.

- **Cause.** The test ran `EXPLAIN (ANALYZE)` on a pool with JIT on, which compiles the statement: 468 ms on an idle PostgreSQL 17.6 here (inlining 348 ms). With the whole suite loading the machine, the compile ran past the probe pool's 5 s statement timeout.
- **Fix** (`51198ce`, its own commit). A plain `EXPLAIN` prints the same `JIT:` section from the planner's decision without compiling, so the test still proves a default pool would JIT the statement and `PG_POOL` would not.
- **Proved on purpose.** With the probe's timeout at 300 ms: red with `EXPLAIN (ANALYZE)` (`canceling statement due to statement timeout`), green with `EXPLAIN`. The timeout is back at 5 s.
- One note for honesty: about a minute into the baseline run, an edit to `infra/caddy/Caddyfile` was made in the worktree and reverted at once. The one spec that reads that file (`iam/investor-portal-host`) passed in the baseline, so it read the unchanged file; the failure above is unrelated to it.

## Built

- **The Caddy check in CI** (the owner's decision 5 of 2026-12-02; ADR-0119). `pnpm check:caddy` (`scripts/check/caddy.sh`), run by CI's new `caddy` job with a 5-minute limit (no other job's timeout changed):
  1. takes `caddy_2.8.4_linux_amd64.tar.gz` from Caddy's GitHub release, once into a cache outside the repository, and checks its SHA-512 on every run;
  2. `caddy validate` on the Caddyfile with invented `example.test` hosts, the deploy script's `/etc/caddy/upstream.caddy` import pointed at a temporary file (the only line that differs, checked);
  3. `caddy fmt` leaves the file unchanged;
  4. serves the file's own `(access_log)` snippet on `127.0.0.1` and sends the four shop link routes, `/r/`, `/track/`, a signed query, `Authorization`, `X-Api-Key`, a session cookie and a device credential, all invented at run time; it fails if any reaches the log or a request's line is missing.

  Each step was made to fail on purpose: the filter's `regexp` removed (a `trk_` token logged), the header deletion removed (`X-Api-Key` and `X-Device-Credential` logged; Caddy redacts only `Authorization` and `Cookie` itself), an indentation changed (`caddy fmt`), a directive misspelt (`caddy validate`), the archive altered (SHA-512). About 2 s locally once the archive is cached. No binary or image is in the repository.
- **BL-134** (abuse case 75). `infra/caddy/Caddyfile` now writes an access log for the API's host, the investor portal's host and the apex, as JSON on standard output (A-461): every path segment that could be a token becomes `:redacted` (the API's own rule), the query string becomes `?:redacted`, and no request or response header is written. `caddy validate` re-run after the change: "Valid configuration". Sentry is not in the repository; `scripts/check/error-reporter.ts` fails the unit suite if an `@sentry/` package arrives without a `beforeSend` through `redactPath` (red first with `@sentry/node` added to `package.json`).
- **Runbooks, one per failure mode that had none** (`docs/runbooks/`, indexed, linked from the alert table):
  - `connection-pool-exhaustion.md` (BL-144) and `serialization-retries-exhausted.md` (BL-145), written from the real log lines of B13 continued 2's burst (`setting could not be read; using its default`; `gave up after 5 attempts on SQLSTATE 40001`), joined to the request by correlation id;
  - `failed-deploy.md` (migration, health wait, smoke gate, `caddy reload`, the watch);
  - `certificate-renewal.md` (the certificate expiry alert pointed at incident response).
- **The purge-and-revoke step for B13 deploy**: `docs/runbooks/link-tokens-in-old-logs.md`. It finds stores kept from images older than PR #152 (`7229fb4`), restricts them, turns the tokens into SHA-256 hashes at once (the tokens are shredded), finds the live receipt, quote, tracking and document links among them with one read-only query, revokes receipts and quotes through `revokeReceiptLink` and `revokeQuoteLink` (tracking and document links lapse at their own expiry), and only then purges. The query was run against a freshly migrated database. The release checklist (DEPLOYMENT section 8) now asks for it once per environment, and for a Caddyfile change to have passed the `caddy` job.

- **A CI red fixed at its cause** (`f0541f8`, its own commit). Push run 47035557685 on `6941911` failed shard 3: `liv/growth-breeding`'s first evidence upload answered 500, and two later tests in the file failed after it. Each test app creates the run's two shared buckets (`hk-test-private`, `hk-test-media`) on first use; two apps doing that at once lose one `CreateBucket` to `BucketAlreadyOwnedByYou`, which the file store turns into a 500. Reproduced against the run's object store: on a fresh bucket, 10 of 10 concurrent pairs lost one create; on the buckets that global setup now creates before any app starts, 0 of 40. The spec passed alone, before and after. Nothing was re-run. The same race exists in `S3ObjectStorage.ensureBucket` itself (development and test only); that is an existing platform function, so it is parked as BL-148 rather than changed.

## Decisions

- **ADR-0119**: CI checks the Caddyfile with the official Caddy release pinned by version and SHA-512, and its access log is filtered (Accepted, backend track; the check is the owner's decision 5). Indexed in ARCHITECTURE section 12.

## Security review (hakorem-security-review)

- **Boundaries:** TB1 the internet to the proxy (the access log), TB6 operators and log stores (the purge step).
- **Checks:**
  - No token, key, cookie or credential reaches the proxy's log; proved on a running Caddy in CI with values made at run time.
  - The check downloads only from Caddy's GitHub release and verifies SHA-512 before use; nothing is vendored.
  - The purge runbook never prints or stores a token: hashes only, the token file shredded; revocation through the application with its audit; superuser reads logged in the incident log; purge after evidence capture when an incident is open.
  - No secret in any file; the planted values in the check are invented at run time and low-entropy.
- **No new abuse path:** nothing new is reachable by a user, so no threat model row from 86 is added. Row 75 now names the Caddy filter, the Sentry guard and the runbook.

## Contract requests (the frontend's `main` at `18b3ee2`)

- CR-001 to CR-067: answered before.
- **CR-068** (who a scheduled report may be sent to, for someone who cannot read staff accounts): **not built here; scheduled into B13 continued 4** (A-464). It is additive and RPT is this lane's, but it is a new operation with its authorisation, wrong-role test and contract version. Named at the top of the closing message for the parent session.

## Contract

Unchanged at **2.63.0**; no shape changed.

## Tests (this machine)

- **`pnpm test:coverage`, the whole suite:**
  - On `6941911` (after the JIT fix and the Caddy work): 420 files and 5,189 tests passed in 1,033 s, coverage 94.54 / 84.69 / 98.01 / 97.46. No file under `src/` changed in this phase, so the 0.01 on branches is run-to-run variation, not a lowered figure; it is back below.
  - **After the last code change** (`f0541f8`, the shared buckets): 420 files and **5,189 tests passed** in 1,038 s, with statements **94.54 %**, branches **84.70 %**, functions **98.01 %** and lines **97.46 %**, each equal to B13 continued 2's final figures.
- **New tests and checks:**
  - `scripts/check/error-reporter.spec.ts` (4), red first with `@sentry/node` added to `package.json`;
  - `pnpm check:caddy`: each of its five steps made to fail on purpose (above);
  - `platform/database-pool` changed (plain `EXPLAIN`), red then green under a 300 ms timeout;
  - the bucket race reproduced and its fix proved with a throwaway spec (not committed): 10 of 10 fresh pairs failed, 0 of 40 on the pre-created buckets.
- **`pnpm test:contract`:** 67 files, 157 tests passed. `pnpm contract:generate` leaves no diff. Lint and typecheck are clean.
- **`pnpm check:caddy`:** valid, formatted, 10 request lines in the access log with no token, key, cookie or credential, about 2 s.

## CI

- Push run 47035293546 on `5c79d87` and 47035454992 on `a0711e4`: **cancelled** by the next push (the workflow's concurrency group), nothing judged.
- Push run **47035557685** on `6941911`: **red**, shard 3 (`liv/growth-breeding`, the bucket race above). The `caddy` job passed there in 11 s. Fixed at its cause in `f0541f8`; nothing re-run.
- Push run **47038129008** on `f0541f8`: **green**.

A report cannot name the runs of the commit that adds it. Every run on the final head, push and pull_request, is named in the closing message to the parent session, and the pull request merges only when each one is green.

## Deferred

- **To B13 continued 4** (unchanged, in this order): data migration with a dry run (the row-level templates with a generated `lists` sheet, DATA_MIGRATION section 16, and a cut-over runner); retention jobs and data-subject requests; the local restore drill, timed; the release checklist and the owner's release review order; the branch protection steps; CR-068.
- **To B13 deploy:** running `link-tokens-in-old-logs.md` on each environment; the Sentry SDK with its `beforeSend` (A-462); watching the access log's volume on the server.
- **Backlog:** BL-144 and BL-145 now carry their runbooks. **BL-148** (new): the platform's `ensureBucket` race in development (below); changing that existing platform function needs the parent session's leave.

## Questions for the owner

- A-461: is keeping the client address in the proxy's access log (with everything else that could identify a link removed) what you want, or should it be masked too?

## Next session

B13 continued 4 (`b13c4-operations`, from `main`), exactly as `docs/prompts/session-openers.md` carries it.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c3-operations.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read docs/OPERATIONS.md section 9, docs/DEPLOYMENT.md sections 7 and 8, docs/DATA_MIGRATION.md
sections 6, 14 and 16, ADR-0022, ADR-0025, ADR-0026, docs/data-model/aud.md, docs/security/DATA_CLASSIFICATION.md
section 4 and docs/security/COMPLIANCE.md. Do not read any other document unless this phase needs it. Load
hakorem-migration, hakorem-endpoint, hakorem-security-review, hakorem-tests, hakorem-runbook, hakorem-release and
hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 4 only, in this order: nothing here calls a real server, DNS, Paystack's live API or a live key.
(d) Operations, the rest: data migration with a dry-run mode (the row-level import templates with a generated lists
    sheet, DATA_MIGRATION section 16, and a runner that validates a whole cut-over folder without writing);
    retention jobs and data-subject requests, as ADR-0026 proposes, never deleting or rewriting a financial, stock,
    audit or document row (COMPLIANCE sections 5.3 and 7, ADR-0022), each control with its wrong-role test and its
    threat model row from 86, reaching the daily exception report; the restore drill against local Docker, with the
    time taken; the release checklist and the owner's release review (what to review, in what order) in
    docs/DEPLOYMENT.md; the exact steps for branch protection after launch.
CR-068: list the staff a scheduled report may be sent to, under rpt.schedule.manage (ids and display names only),
    with its wrong-role test and a contract changelog entry.
Split at the first part your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c4-operations.md, and merge into main when every run on the pull request
is green.
```
