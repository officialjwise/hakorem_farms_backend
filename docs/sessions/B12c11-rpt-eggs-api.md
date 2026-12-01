# B12 continued 11: the egg reports (split after them)

Date: 2026-12-01 · Branch `b12c11-rpt-eggs-api`, from `main` at `a609a53` (#157, B12 continued 10) · Status: **phase split (A-428): the four egg reports built to their gate; CR-067, BL-108 and the public API move to B12 continued 12.** The pull request merges only when every run on its head is green (named in the closing message to the parent session).

Run as a fresh agent inside the 2026-11-15 overnight session: the parent session cannot issue /clear or /compact, so each phase starts in a new context that reads only this handoff from disk.

**Lane A** has finished (B09c merged 2026-11-23). Lane A items still open: the hand-paid sandbox card cases and the live card key, both B13's. This phase ran alone.

## Assumptions made this session (in `docs/ASSUMPTIONS.md`)

| ID | What | Who confirms |
| --- | --- | --- |
| A-424 | **Eggs sold by shop and channel.** An egg is a product whose base unit is `EGG`; its crate is its live `CRATE` conversion. The egg lines of orders completed in the period (their Africa/Accra completion day), per branch and channel: crates sold by the crate, loose eggs (lines in any other unit), eggs in all by the live factor; net and tax each line's own invoice or receipt line. A later return is not taken off (as `SALES_SUMMARY`, A-408). `rpt.report.read`. | Owner |
| A-425 | **The margin per crate after breakage.** Only products with a crate. Crates sold product by product to three places; cost of sales by CST's rule (the line's issues, a reversal or a return made by completion taking back, a settled negative-stock cost added); breakage every egg written off from stock at the branch in the period (not receipt rejections). Price and cost per crate each half-up once; the margin per crate is price less cost per crate, unsigned with `marginIsNegative`; its percent over the price per crate; nothing over cost (markup) shown. `cst.margin.read`. | Owner |
| A-426 | **Breakage by stage and reason.** Every `ADJUST_LOSS` of an egg product (a reversal taking back) at cost, staged by its adjustment's origin: a pick's breakage "Cracked at picking", a van write-off "Rejected at the door", any other "Broken in store"; every reason listed. "Received broken" is posted receipts' `CRACKED` and `BROKEN` rejections, with no value (never stocked), kept apart in the totals. `rpt.report.operational`. | Owner |
| A-427 | **Eggs on hand at cost.** As `STOCK_ON_HAND` (today only, A-411), per branch, location and product: whole crates, loose eggs, eggs, value at cost as inventory values each line. `rpt.report.operational`. | Owner |
| A-428 | **The split.** Built and merged here: A-424 to A-427. Moved to **B12 continued 12** (`b12c12-pay-api`, before B09r): CR-067, BL-108 and the public API, with a split point between CR-067 with BL-108 and the public API. | Parent session |

A-299 and A-429 to A-439 are unused and stay with lane B's block; so are ADR-0111 to ADR-0114, BL-137 to BL-149 and threat model rows 77 to 82.

**ADR conflicts: none. No stop.** **ADR-0110** (new, Proposed): the egg reports count eggs by the base unit `EGG` and a crate by its live conversion, read four new narrow published views on the reporting connection, take cost of sales by CST's own rule and state every margin over the price. **Contract 2.58.0, minor**: no field, parameter or status of an implemented operation removed, renamed or retyped; no operation added. **Phase split** (A-428, ADR-0026 Amendments, new opener section "B12 continued 12").

**For the parent session to schedule:**
- **B12 continued 12** (inserted in the openers, before B09r): CR-067 (`pendingApproval` on `Payment` and `ReconciliationBreak`), BL-108 (`PROVIDER_PAID_AFTER_FAILURE` for mobile money) and the public API. CR-067 is larger than small and additive (a composite field on two answers, read across IAM's approvals and PAY's breaks); it is not declined.

Phase, scope and gate, as confirmed at the start:
1. **Phase:** B12 continued 11 (`b12c11-rpt-eggs-api`, from `main` `a609a53`), the only agent building.
2. **Scope:** the opener's, with CR-067 added by the parent session between the egg reports and the public API (ADR-0026 Amendments); split at the first boundary this context would reach: the egg reports built; CR-067, BL-108 and the public API to B12 continued 12.
3. **Gate:** for what was built: runReport answers the four egg report codes in their contract examples' columns, on screen and as PDF and XLSX, each tied to its module of record (eggs sold to ORD's completed lines, cost and breakage to INV's movements, stock to `getStockOnHand`). **Passed** (below).

## Baseline (before any change)

`pnpm test:coverage` on `main` at `a609a53` (2026-12-01), nothing changed in the worktree while it ran: **397 files, 4,909 tests passed, none failed or skipped.** Statements 94.44 %, branches 84.42 %, functions 98 %, lines 97.41 %.

## Contract changes

**2.58.0, minor** (entry in `docs/CONTRACT_CHANGELOG.md`):
- `runReport` answers `EGG_SALES_BY_SHOP`, `EGG_CRATE_MARGIN`, `EGG_BREAKAGE` and `EGG_STOCK_VALUATION` on screen, PDF and XLSX, each with a named example; their columns and rules in the description.
- `listReportDefinitions` lists them to whoever may run them; its example lists the four.
- 617 operations from code, 52 planned; Redocly clean, no warnings.

## Built

| Item | What |
| --- | --- |
| Migration **0400** (MDM) | View `mdm.pub_product_unit`: each product's base unit (1/1) and each live conversion into it. |
| Migration **0401** (ORD) | View `ord.pub_pick_breakage`: the stock adjustment each pick breakage raised. |
| Migration **0402** (DEL) | View `del.pub_delivery_write_off`: the posted adjustment of each van write-off. |
| Migration **0403** (INV) | View `inv.pub_goods_receipt_rejection`: what posted receipt lines rejected, in the base unit, with the reason. |
| Migration **0404** (RPT) | The four definitions. |
| RPT domain | `eggs.ts` (`eggSalesByShop`, `eggCrateMargin`, `eggBreakage`, `eggStockValuation`, `cratesOf`, `cratesAndLoose`), the four codes' columns and parameter shapes; 100 percent. |
| RPT application and infrastructure | `Reports` reads and tabulates the four; `PgReportSource.eggUnits`, `eggSaleLines`, `eggLosses`. |
| Docs | ADR-0110 and its index row; A-424 to A-428; ADR-0026 Amendments (CR-067 added, then the split); the openers (B12 continued 12, its reference row, this section's notes); `rpt.md`, `mdm.md`, `ord.md`, `del.md`, `inv.md`; the RPT card; `docs/API.md`. |

## Decided

ADR-0110. The rest are A-424 to A-427.

## The gate, proved by running it

- `test/integration/rpt/egg-reports.integration.spec.ts` (8 tests, the seeded farm with its trading day and six big eggs broken in store through INV's adjustment): the four listed with their parameters and formats; every other role refused each, the Accountant the stock ones; parameters read strictly. **Eggs sold per channel equal ORD's completed lines (`ord.sales_order_line`, crates and eggs by `mdm.uom_to_base`), net and tax their own BIL lines; the margin's cost of sales equals INV's sale issues of those lines, its breakage the adjustment's movement, and its per-crate figures and percent are worked from them half-up once; breakage in store equals the write-off movement; eggs on hand equal `getStockOnHand`'s quantities and total value at cost.** Each of the four as PDF and XLSX by the worker, its row count the screen's. **Seen red by mutation:** breakage left out of the cost per crate, every loss staged at picking and net sales read as nothing failed 5 of 8.
- The stages proved where they are made: `test/integration/ord/pick-breakage.integration.spec.ts` (eggs broken on the pick are "Cracked at picking", their eggs and value the write-off's), `test/integration/del/van-returns.integration.spec.ts` (a crate written off from the van is "Rejected at the door"), `test/integration/inv/receipt-order-value.integration.spec.ts` (eggs a posted receipt rejected as `CRACKED` or `BROKEN` are "Received broken" with no value, totalled apart).
- Unit: `src/modules/rpt/domain/eggs.spec.ts` (16 tests: whole eggs and crates half-up once, whole crates and loose eggs, the four tabulations, an exact half pesewa per crate up and one below half down, a loss per crate, a product with no crate, no crate sold, the largest amount, the shapes and schedules). **Seen red** before the code.
- Contract: `test/contract/b12c11/egg-reports.contract.spec.ts` (each answer's columns equal its named example's).
- Changed: `report-runs` (the definition list and its pages), the rollback walk (0400 to 0404).

## Security review (hakorem-security-review)

Boundaries crossed: TB2 back office (reports), TB8 the database (four new views and their grants). SECURE_CODING_STANDARDS.md run item by item: SC-01 (parameters strict by shape), SC-02 (every run authorised in the handler with each definition's own permission for the whole branch; wrong roles refused for every code, tested), SC-03 and SC-04 (parameterised SQL only), SC-05 (integer pesewas, half-up once, signs as a column, the largest amount tested), SC-06 (idempotency kept; nothing else writes), SC-07 and SC-08 (no new log line; the views carry no supplier, address, contact or person), SC-09 to SC-14 (no cookie, CORS, rate-limit group, upload, webhook or external call), SC-15 and SC-16 (no empty catch; the existing envelope), SC-17 (no approval), SC-18 (no restricted field), SC-19 to SC-21 (no outbound URL, dependency or secret), SC-22 and SC-23 (nothing financial written), SC-24 (runs and exports audited as before). **Exports (abuse cases 9 and 76):** an egg report file is an ordinary export: permission, bulk above 100 rows with step-up (A-406, unchanged), audited with its row count, `BULK_EXPORT` on the exception report. **No new abuse path, so no new threat model row**; rows 77 to 82 stay free for the public API. Not applicable, with reason: identity, sessions, payments, webhooks and uploads (none touched).

## Contract requests (the frontend's `main` at `531d99d`)

- **CR-060:** **implemented** in 2.58.0 (the four codes, each listed with its parameters and a named example, SCREEN, PDF and XLSX). Breakage is per branch, stage and reason (the CR's four kinds are the stages, the reason code beside); eggs on hand per branch, location and product.
- **CR-067:** moved to B12 continued 12 (A-428), with its gate in the opener; not declined.
- Every other request is answered as the last reports left them. Nothing declined.

## Seed

Not extended: the egg reports read what the seeded farm already holds (the trading day's three crates of big eggs sold at the counter and online, the big eggs' lot at the shop). A seeded schedule of an egg report would change the seeded schedule's exact row and needs the Owner as its maker (the Accountant may not run the stock ones); the existing seeded schedule shows how one is made. No password, token or key seeded; no place outside the seeded farm named.

## Tests (this machine)

| Layer | Result |
| --- | --- |
| Unit and integration, the whole suite (`pnpm test:coverage`) | **399 files, 4,936 tests passed, none failed or skipped**, on `986534c` (2026-12-01) after the last code and spec change: statements 94.47 %, branches 84.46 %, functions 98.01 %, lines 97.42 % (the baseline was 94.44, 84.42, 98, 97.41). Every full-coverage gate held, `src/modules/rpt/domain` at 100 %. Only this report followed. |
| Contract (`pnpm test:contract`) | 63 files, 152 tests passed; `contract:generate` unchanged after the last change |
| Lint (ESLint, lint fixtures, test placement, schema names), typecheck, Redocly, `contract:generate` | Clean |
| End to end | Not run on this machine (the API image cannot be built here: the sandbox cannot reach the Alpine package mirror, as in B12 continued 7 to 10). CI's fresh-clone job runs `test:e2e` and `test:smoke`; its run is named in the closing message. |

## Deferred

- **B12 continued 12** (A-428): CR-067, BL-108 and the public API (keys and webhooks).
- BL-135, BL-136 as before; a past day's stock report (A-411, A-418).
- B09r; B13 (BL-134 stands; NFR-001's k6 run covers the reports).

## Questions for the owner

- A-406 (still open): is a report export bulk above 100 rows (as built) or above 1,000?
- A-413 (still open): mortality per 1,000 head-days, or a percentage of the head?
- A-425: should the egg margin be read by whoever reads sales (`rpt.report.read`), or only by those who read margins (`cst.margin.read`, as built)?
- A-426: should eggs received broken carry the receipt's own cost (the supplier's claim) instead of none?

## Notes for the frontend track

- **2.58.0:** the four egg reports run on `runReport` like every other report and are listed by `listReportDefinitions`. Show `marginPerCratePesewas` with `marginIsNegative`, never a sign of your own; a null per-crate figure means no crate was sold. `EGG_BREAKAGE`'s `valueAtCostPesewas` is null for eggs received broken (never stocked), and its totals keep them apart (`eggsRejectedOnReceipt`). `EGG_STOCK_VALUATION`'s `to` is today only.

## CI

A report cannot name the runs of the commit that adds it. Every run on the final head (this report's commit), push and pull_request, is named in the session's closing message to the parent session, and the pull request merges only when each one is green.

## Next session

B12 continued 12 (`b12c12-pay-api`, from `main`), exactly as `docs/prompts/session-openers.md` carries it:

```text
Read CLAUDE.md, docs/SHARED_BRIEF.md and the B4 to B12 section of docs/BUILD_PROMPT.md.
List docs/sessions/ and read only the most recent report (docs/sessions/B12c11-rpt-eggs-api.md).
Read ../frontend/docs/CONTRACT_REQUESTS.md as committed on the frontend's main (CLAUDE.md): implement what is
reasonable, record in the report what you declined and why, never edit that file and never open frontend source.
For this phase, read CR-067 on the frontend's main, BL-108 in docs/BACKLOG.md, the API requirement block of docs/SRS.md
(nothing else from the SRS), docs/data-model/pay.md, iam.md and api.md, the PAY, IAM and API cards in
docs/MODULE_BOUNDARIES.md, ADR-0023, ADR-0026, ADR-0035 and section 4 of docs/security/THREAT_MODEL.md (cases 9, 73 and
76, and the rows 77 to 82 this phase may add). Use docs/prompts/module-build-prompt.md as the recipe. Load
hakorem-endpoint and hakorem-security-review.
Do not read any other document unless this phase needs it.

Confirm in three lines: the phase, its scope, and its gate.
Then execute B12 continued 12 only, on branch b12c12-pay-api, in this order (PAY and IAM are shared: additive only, a
new read through IAM's index.ts for the approval by subject and no change to any existing function's answer; ask the
parent session first before changing an existing function):
1. PAY: `pendingApproval` on `Payment` and `ReconciliationBreak` (CR-067), always sent, null when nothing waits, in the
   requested `PendingApproval` shape: `waitsOn` names the approving permission and the seeded role codes that hold it
   at the branch (never people's names) and that the requester cannot decide it; no new permission. Tests: a waiting
   reversal shows on the payment and on a check about it; a waiting confirmation shows on both; null once decided or
   cancelled; `EXPIRED` past `expiresAt`; a reader without `iam.approval.read` still sees the field but cannot open the
   request.
2. PAY: BL-108, a mobile money success the provider reports after the payment had failed is raised as a break
   (`PROVIDER_PAID_AFTER_FAILURE`), as a card's is, and reaches the daily exception report.
3. API: the public API with keys (hashed, scoped, revocable, rate-limited; a key never in a log line) and webhooks
   (signed, replay-safe, retried through the outbox; hakorem-security-review; abuse cases 77 onward reach the
   exception report). Extend the seed with an API client that has no usable secret; never seed a password, token or
   key.
Stop at the gate and write docs/sessions/B12c12-pay-api.md.
```
