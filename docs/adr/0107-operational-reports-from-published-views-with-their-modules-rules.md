# ADR-0107: Operational reports read their modules' published views and reuse those modules' own pure rules

- **Status:** Proposed (the owner reviews A-411 to A-415)
- **Date:** 2026-12-01
- **Session:** B12 continued 8
- **Deciders:** backend track; the owner reviews A-411 to A-415

## Context

FR-RPT-002 asks for six operational reports: stock on hand, ageing stock, expiring lots, mortality rate, feed
conversion ("as in FR-LIV-016") and delivery performance. ADR-0106 decided that every report is a `ReportSource` read
over published views on the reporting connection (`hk_report`), a pure tabulation in RPT's domain and its columns as in
the contract's example. ADR-0023 adds that figures of record come from their module (stock on hand from inventory) and
that RPT presents a module's computation rather than recomputing it. Two of the six figures are computations the owning
module already makes and shows elsewhere: inventory values each balance line by splitting its cost pool with `allocate`
(`getStockOnHand`, CR-001), and LIV states feed conversion per pen and per flock (`listGrowth`, FR-LIV-016, A-159). A
second implementation of either in RPT would drift from the screen the farm already reads. RPT's fact tables
(`rpt.stock_position_fact`, `rpt.livestock_fact`, `rpt.delivery_fact`) do not exist yet, and a per-day livestock fact
cannot state LIV's feed conversion, which is not additive by day.

## Options considered

1. **Read the modules' own services on the application's connection.** Exact figures with no new code, but a report
   would then read any table `hk_app` can, against ADR-0106.
2. **Project the facts first and read only `rpt`.** ADR-0023's long-term shape, but a projection of each figure, its
   rebuild and its drift check are a phase of their own, and feed conversion still could not be summed from daily rows.
3. **Read published views on the reporting connection, and apply the owning module's own pure functions to them.**
   INV, LIV and DEL publish the views; INV publishes its line valuation and LIV its growth rules (already pure, in their
   `domain/`) through their `index.ts`; RPT's application applies them to the rows it read.

## Decision

Option 3.

- **Views, additive, granted to `hk_report`:** `inv.pub_stock_unit` (migration 0386), `del.pub_delivery` (0387),
  `liv.pub_batch`, `liv.pub_animal`, `liv.pub_weighing`, `liv.pub_feed_allocation` (0388), beside the existing
  `inv.pub_stock_on_hand`, `inv.pub_stock_value`, `inv.pub_movement` and `mdm.pub_product`. None carries a cost of a
  person, an address, a contact or a supplier.
- **Rules reused, not copied:** INV exports `valueBalanceLines` and `balanceLineKey` (pure, beside `valueLines`); LIV
  exports `groupGrowth`, `feedShare` and `headOf`. RPT imports them through `index.ts` from its application layer
  (layer 11 over layers 5 and 6). Nothing else of either module is imported, and no module imports RPT.
- **Definitions** are rows of `rpt.report_definition` (0389), each `OPERATIONAL` with `rpt.report.operational`.
- **Stock reports read the position as it stands** (A-411): `to` is today; a past date waits for the daily stock
  position fact.
- RPT's fact tables, their projector and FR-RPT-010's nightly drift comparison follow in B12 continued 9 (A-416).

## Consequences

- The stock reports' totals equal `getStockOnHand`'s to the pesewa, and the feed conversion report states LIV's own
  ratio for a flock and for a pen's animals, by construction and by test.
- A change to inventory's line valuation or LIV's growth rules changes the reports with them; a change to a published
  view is a contract between modules (ADR-0011) and needs its own migration.
- The reports stay on `hk_report`: they cannot read a module's table, and the statement timeout and pool of two hold.
- Binds: `docs/data-model/rpt.md`, `inv.md`, `liv.md`, `del.md` (the views), the RPT card in `docs/MODULE_BOUNDARIES.md`,
  `docs/API.md` (RPT).

## Verification

`src/modules/rpt/domain/operational.spec.ts` and `src/modules/inv/domain/valuation/pool-lines.spec.ts` (exact values);
`test/integration/rpt/operational-reports.integration.spec.ts` (stock reports equal to inventory's own values, the
as-of and window rules, every code as PDF and XLSX, every wrong role refused);
`test/integration/liv/growth-breeding.integration.spec.ts` (feed conversion equal to `listGrowth`, mortality per 1,000
head-days by hand); `test/integration/del/routes.integration.spec.ts` (deliveries on time as DEL holds them).
