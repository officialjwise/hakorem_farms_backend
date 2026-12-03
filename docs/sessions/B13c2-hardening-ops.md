# B13 continued 2: local performance and smoke (split after (c))

Date: 2026-12-03 · Branch `b13c2-hardening-ops`, from `main` at `50a9368` (#164, B13 continued) · Status: **gate of (c) passed; phase split (A-299).** (d) operations moves unchanged to **B13 continued 3** (`b13c3-operations`). The pull request merges only when every run on its head is green; those runs are named in the closing message to the parent session.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What |
| --- | --- |
| A-299 | B13 continued 2 splits after (c); (d) moves unchanged to B13 continued 3, before B13 decisions |
| A-456 | The smoke users (Abena Ofori, a Cashier at `TST`, branch-wide because of BL-142; Kojo Addo, a Manager and the Accountant at `TST`). `.env.smoke` is written by `pnpm smoke:prepare`. A run uses one code, so two runs need 30 s between them. Step 5's "recorded" is proved by abuse case 5's integration test |
| A-457 | The local load figures: API and worker on the host, one 4-core machine for everything, the seeded farm rather than the performance dataset (A-068 stays open) |
| A-458 | `pnpm load:prepare`: development or test databases only; load clerks, tills and produce at `TST` through the services; the rate limits raised by setting rows |
| A-459 | How k6 paces users: a 30 s ramp and a 60 s hold; shifts open before trade; a counter user sells every 5 to 15 s. A `--pace=0.5` run records the branch's ceiling. The thresholds are not loosened |
| A-460 | The local ZAP scan: the API scan, passive, without a session, against `127.0.0.1` only |

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Its open items are the hand-paid sandbox card cases and the live card key, both now B13 deploy's. This phase ran alone. A container restart part-way through stopped this agent once; the coordinating session restarted it, and the work resumed from the branch as committed.

## Baseline (before any change)

`pnpm test:coverage` on `50a9368`: 416 files, 5,171 tests passed. Coverage was statements 94.53 %, branches 84.68 %, functions 98.00 % and lines 97.46 %. It took 1,246 s.

## Built

- **The smoke suite, all seven steps** (`test/smoke/trading.smoke.spec.ts` beside `health.smoke.spec.ts`; TEST_STRATEGY 3.5). The run:
  1. signs in the smoke cashier and the smoke supervisor, the supervisor with a code;
  2. reads the catalogue;
  3. enrols a device on `SMK1` at the test branch, opens a shift, sells one cabbage, has the cashier ask for the void and the supervisor approve it;
  4. closes and signs off the shift and revokes the device;
  5. has a bad-signature Paystack webhook refused (the HMAC is made at run time);
  6. waits for the receipt's archived rendering;
  7. reads a balanced trial balance.

  `pnpm test:smoke` refuses to start without the six smoke values and fails any run over 60 s. Locally it took about 3.5 s, twice in a row, and the stock came back to 48. A failed run is tidied by the next one.
- **ADR-0116: the System grants the Owner at the test branch.** Commit `f670075`. Why: a grant needs a granter holding the role at the branch, so nobody could ever be granted at `TST`. The smoke users therefore had no way in. It is `AccessAdmin.bootstrapTestBranchOwner`: SYSTEM only, no route, once, only at a live `is_test` branch, only for a person who is the Owner elsewhere, through `grantInside`, so it is audited and published. **No existing grant, role or permission changes.** It adds one grant at `TST` and an optional `testBranch` field on `iam.RoleGranted`. Every grant at the test branch is on the daily report as abuse case 85 beside 16 (threat model row 85, residual risk R24).
- **The seeded farm's smoke corner**, unit `smoke-services`. It holds the Owner's `TST` grant, the two smoke users, the `TST` site and shop floor, the till `SMK1` and 48 cabbages harvested there; Dodowa is untouched and a second run writes 0. `pnpm run setup` runs `pnpm smoke:prepare`, which enrols the supervisor's authenticator and writes `.env.smoke`.
- **ADR-0117: no JIT on the transactional pools.** Commit `perf(platform)`, agreed with the coordinating session first. The first k6 run missed the write target with one clerk alone. The cause: PostgreSQL JIT-compiled the stock ledger's negative-stock statement on every sale. Two calls of `mdm.location_stock_facts` guessed at 1,000 rows each put its cost at 8,846,476, and compiling took 200 ms to 1.2 s for a statement that runs in 1.3 ms. `createPool` now takes `jit: false` for `PG_POOL` and the sealer's pool; the reporting pool and any other keep the server default (tested). The fastest sale fell from 843 ms to 141 ms. The estimate itself is MDM's (BL-143).
- **k6 for every target** (`test/load/`; ADR-0118, the image pinned by digest). `pnpm load:prepare` and `pnpm load:run -- <scenario>` against the local stack only. The figures are in OPERATIONS section 12, marked local:

  | Target | Required | Result |
  | --- | --- | --- |
  | Reads, 50 users | p95 under 300 ms | **missed: 663 ms**, all from the order list (BL-147) |
  | Writes, 50 users | p95 under 600 ms | **missed: 848 ms**, 0 retries. One branch's sales are serial under its series locks, with a ceiling of 5.4 a second (BL-146) |
  | Mixed, 50 back office and 500 storefront | no degradation | reads held (p95 52 ms); sales degraded (p95 3.25 s) |
  | Heavy report during sales | the write target holds | **missed: sales p95 693 ms**; reports 70 ms |
  | Offline backlog | 500 synced exactly once | `offline-sync-500.integration.spec.ts`, in the full suite |

  No target was loosened. Each miss is open, with its cause recorded, for the owner and for B13 deploy's staging run.
- **Found under a burst**, with nothing changed in lane A's modules or the platform's settings:
  - BL-144: 50 shift openings at once ran the pool dry, because a setting read takes a second connection.
  - BL-145: a transaction that fails five serialization attempts answers 500.
  - Both are for B13 continued 3's runbooks.
- **ZAP** (`zaproxy/zap-stable` by digest; A-460): the API scan of the whole contract, passive, against `127.0.0.1`. 721 URLs, 106 rules passed, no warning or failure. The staging command for B13 deploy is in TEST_STRATEGY 13.3.

## Security review (hakorem-security-review)

- **Boundaries:** TB2 back office (grants), TB3 POS devices (the run's devices), TB5 payment webhooks (the smoke's bad signature).
- **Checks:**
  - The bootstrap is SYSTEM-only, with no route; it is tested refusing a person, a non-test branch, an unknown branch and a non-Owner.
  - A grant at `TST` still needs the Owner's step-up.
  - Every grant there is on the daily report (case 85, tested both ways).
  - No secret is in the repository. The smoke and load credentials come from `.env` and `.env.smoke` (ignored, mode 600), or a server's secrets file. They are passed to k6 by name, never on the command line. The TOTP code is made at run time. The webhook signature uses a key built at run time.
  - Every device a run enrols is revoked before it ends.
  - `load:prepare` refuses production and staging. `load:run` and ZAP reach `127.0.0.1` only.
- **Not applicable:** uploads, exports and payments (none changed).

## Contract requests (the frontend's `main` at `4d28353`)

Nothing new: CR-001 to CR-067 are all answered.

## Contract

Unchanged at **2.63.0**; no shape changed. The `testBranch` field is on an internal event only.

## Tests (this machine)

- **`pnpm test:coverage`, the whole suite:**
  - On `8fd37aa`: 419 files and 5,185 tests passed in 1,054 s, with coverage 94.55 / 84.71 / 98.02 / 97.47.
  - After the last code change (`131f71d`, below): 419 files and **5,185 tests passed** in 1,088 s, with statements 94.54 %, branches 84.70 %, functions 98.01 % and lines 97.46 %. Each figure is at or above the baseline.
- **New tests:**
  - `iam/test-branch-owner` (5);
  - `platform/smoke-seed` (4);
  - `platform/load-prepare` (3);
  - `platform/database-pool` (+1), red first: `expected 'on' to be 'off'`;
  - case 85 in `rpt/domain/exceptions.spec.ts`, red first without the classifier change.
- **`pnpm test:contract`:** 67 files, 157 tests passed. `pnpm contract:generate` leaves no diff. Lint and typecheck are clean.
- **`pnpm test:smoke -- --base-url=http://127.0.0.1:3000`:** 7 of 7 in about 3.5 s, twice. This is the local stack with the API and worker on the host.

## CI

The first head, `dc44d32`, was red on both runs: push 47016457018 and pull_request 47016496236. The cause was static analysis: njsscan's `node_secret` read a `fail()` message ending in "secret" in `scripts/smoke/prepare-local.ts` as a hardcoded secret. Fix `131f71d` rewords it as "key". Both runs on `131f71d` were then green: push 47017799859 and pull_request 47017805189. Nothing was re-run or retried.

A report cannot name the runs of the commit that adds it. Every run on the final head, push and pull_request, is named in the closing message to the parent session, and the pull request merges only when each one is green.

## Deferred

- **To B13 continued 3** ((d) unchanged): runbooks, including BL-144 and BL-145; data migration with a dry run; retention and data-subject requests; the local restore drill; BL-134; the purge step; the release checklist and review order; branch protection; the Caddy check in CI.
- **To B13 deploy:**
  - the System's `TST` grant on each server and the smoke users' secrets (DEPLOYMENT 5.2);
  - the load runs on staging with the performance dataset;
  - the authenticated ZAP scan.
- **To the backlog:** BL-141 (staffing a new branch), BL-142 (a location-scoped cashier's void), BL-143 (the 1,000-row estimate), BL-146 (serial sales a branch), BL-147 (the order list).

## Questions for the owner

- BL-146: the write target misses because a branch's sales are serial (ADR-0015, gap-free numbers). Is "50 concurrent users" meant at one branch, or across the farm? Should the numbers be taken at the end of the transaction, or kept per till?
- A-459: is a counter sale every 5 to 15 seconds per user the right load for the target?

## Next session

B13 continued 3 (`b13c3-operations`, from `main`), exactly as `docs/prompts/session-openers.md` carries it.

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B13 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B13c2-hardening-ops.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md).
For this phase, also read docs/OPERATIONS.md, docs/DEPLOYMENT.md, docs/DATA_MIGRATION.md, ADR-0025, A-454, BL-134,
BL-144, BL-145 and docs/security/COMPLIANCE.md. Do not read any other document unless this phase needs it. Load
hakorem-runbook, hakorem-release, hakorem-security-review, hakorem-migration and hakorem-adr as each part needs.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B13 continued 3 only: nothing here calls a real server, DNS, Paystack's live API or a live key.
(d) Operations: one runbook per failure mode, including the ones B13 continued 2 found under load (BL-144 and
    BL-145); data migration with a dry-run mode; retention jobs and data-subject requests, as ADR-0026 proposes;
    the restore drill against local Docker, with the time taken; BL-134 (the Caddy access log, which
    infra/caddy/Caddyfile does not write yet, and Sentry filtering of customer tokens and API keys, in the
    repository's config, tested where it can be); a runbook step for B13 deploy to purge or restrict logs and traces
    from before B12g's token fix and revoke the links they name; the release checklist and the owner's release
    review (what to review, in what order) in docs/DEPLOYMENT.md; the exact steps for branch protection after launch;
    caddy validate on infra/caddy/Caddyfile in CI with a Caddy pinned by exact version and checksum (the owner's
    decision 5 of 2026-12-02; A-454 records the route that worked here), under an ADR, inside the shard time limits.
Split at the first part your context will not carry to a merged green gate ("If a session cannot finish").
Stop at the gate, write docs/sessions/B13c3-operations.md, and merge into main when every run on the pull request
is green.
```
