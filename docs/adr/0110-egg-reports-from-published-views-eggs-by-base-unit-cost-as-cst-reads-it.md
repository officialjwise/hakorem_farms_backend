# ADR-0110: The egg reports read eggs by their base unit from published views, cost as CST reads it

- **Status:** Proposed (the owner reviews A-424 to A-427)
- **Date:** 2026-12-01
- **Session:** B12 continued 11
- **Deciders:** backend track; the owner reviews A-424 to A-427

## Context

CR-060 (the owner's F12 brief) asks for four egg reports on `runReport`: eggs sold by shop and channel, the margin
per crate after breakage, breakage by reason and shop, and eggs on hand at cost, "quantities in eggs, the base unit,
with the crate's figure beside them". ADR-0106 reads every report on the reporting connection (`hk_report`: published
views and RPT's own tables only); ADR-0107 applies the owning module's own rules to its published views. Four things
were not published: a product's base unit and its conversions (MDM keeps them in `mdm.product` and
`mdm.product_uom_conversion`, read by `mdm.uom_to_base`, which `hk_report` may not call); which stock adjustments a
pick's breakage raised (`ord.pick_breakage`); which a failed delivery's write-off from the van raised (`del.delivery`);
and what a goods receipt rejected and why (`inv.goods_receipt_line`). Eggs broken in store, at picking and at the door
all leave stock as an `ADJUST_LOSS` with a `STOCK_ADJUSTMENT` reason, usually `BREAKAGE`, so the reason alone cannot
tell the owner's stages apart. CST already reads the cost of a sale line from INV's movements (`cst.refresh_margin_cost`,
ADR-0102): the line's issues, a reversal taking back, a return taking back.

## Options considered

1. **Read the base unit and the conversions through `MasterDataRefs` on the application's connection, and tell the
   stages apart by reason code only.** No new view, but a report would read every completed line to find the eggs, and
   "broken in store" and "cracked at picking" would be one row.
2. **Project egg facts into RPT tables.** ADR-0023's long-term shape, but a second copy of sales, cost and stock to keep
   in step with nothing yet asking for history.
3. **Publish four narrow views (additive), read them on the reporting connection, and take cost of sales by CST's own
   rule.**

## Decision

Option 3.

- **An egg is a product whose base unit is `EGG`** (A-303); its crate is its live `CRATE` conversion into the base.
  Nothing names a SKU or a fixed 30.
- **Views, additive, granted to `hk_report`:** `mdm.pub_product_unit` (each product's base unit at 1/1 and each live
  conversion into it; migration 0400), `ord.pub_pick_breakage` (the adjustment each pick breakage raised; 0401),
  `del.pub_delivery_write_off` (the adjustment each van write-off raised; 0402) and `inv.pub_goods_receipt_rejection`
  (what posted receipts rejected, in the base unit, with the reason; 0403). None carries a price, a supplier, an
  address or a person.
- **Eggs sold** are ORD's completed lines (`ord.pub_completed_sale_line`) on their completion day; their net and tax are
  their own invoice or receipt line's (`bil.pub_document_line`, `bil.pub_document_line_tax`); their cost of sales is
  CST's rule over `inv.pub_movement`, limited to movements made by the time the order completed, with any settled
  negative-stock cost (`inv.pub_negative_stock_cost`).
- **Breakage** is every `ADJUST_LOSS` of an egg product in the period (a reversal taking back), staged by where its
  adjustment came from: a pick's breakage, a van write-off, or else the store; eggs a posted receipt rejected as
  `CRACKED` or `BROKEN` are listed as received broken with no cost, since they never entered stock (A-269).
- **Eggs on hand** are the stock reports' own read (`inv.pub_stock_on_hand`, `inv.pub_stock_value`, valued by INV's
  `valueBalanceLines`, A-411), as of today.
- **Definitions** are rows of `rpt.report_definition` (0404): the sales report with `rpt.report.read`, the margin with
  `cst.margin.read` (cost beside price, as CST's margin report), breakage and stock with `rpt.report.operational`.
- **Margins are over the price:** (price less cost) over price; nothing over cost is shown (that would be markup,
  named markup; the owner, 2026-11-23).

## Consequences

- Positive: each figure ties to its module of record (ORD's lines, BIL's lines, INV's movements and position); the
  reports stay on the reporting connection; no RPT table and no second costing rule.
- Negative: the margin's cost query reads movements by line reference over the period's lines; on the seeded farm it
  answers well inside the statement timeout, and NFR-001's k6 run in B13 covers it. A past day's eggs on hand waits for
  the daily stock position fact, as A-411 and A-418 say.
- Follow-up: none required. CR-067 and the public API move to B12 continued 12 (A-428).
