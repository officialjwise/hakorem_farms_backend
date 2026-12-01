# ADR-0108: Reporting facts refreshed from published views on events, and scheduled reports as each recipient's own export

- **Status:** Proposed (the owner reviews A-417 to A-419 and A-297)
- **Date:** 2026-12-01
- **Session:** B12 continued 9
- **Deciders:** backend track; the owner reviews A-417 to A-419 and A-297

## Context

ADR-0023 asks for fact tables in `rpt` fed by events, rebuildable, and a nightly comparison of key totals (sales,
stock value) with the modules of record that raises an alert and corrects nothing (FR-RPT-009, FR-RPT-010). ORD
completes a sale on more than one path: at the counter (`ord.OrderCompleted`), on collection, on delivery, and later
when a delivered or collected order's document is settled by a payment, a deposit or a credit note, a path that
publishes no ORD event of its own; a void removes a sale from ORD's published completed sales. An event-carried copy
of every figure would miss the settlement path and duplicate ORD's rules. Inventory publishes its position and its
cost pools as they stand, with no valuation history (A-411). FR-RPT-006 asks for scheduled reports by email, once
per occurrence, to recipients who hold the report's permission when it runs; the export path (ADR-0106) already makes
an export as its asker, over the branches the asker reads, with the permission checked again when the file is made.

## Options considered

1. **Event-carried facts.** Each fact built from the event's payload. Fragile: the settlement path has no ORD event,
   and the projector would restate ORD's rule of what a sale is.
2. **Facts refreshed from the module's published view, keyed by what an event names (as CST does, ADR-0102).** The
   event says which order and which day changed; a `SECURITY DEFINER` function replaces those rows from
   `ord.pub_completed_sale`; a rebuild replaces every row the same way.
3. **No facts: compare the views with themselves.** Nothing to drift, and nothing for FR-RPT-009 to read.

For schedules: (a) one export made as the schedule's maker and sent to every recipient, or (b) one export per
recipient, made as that recipient.

## Decision

Option 2, and (b).

- **Sales.** `rpt.sale_fact` (PROJECTION, migration 0391): one row per completed sale. The consumer
  `rpt.reporting-facts` (A, serializable) reads the events that can change ORD's completed sales (A-417) and calls
  `rpt.refresh_sale_facts(order ids, business dates)`; `ReportingFacts.rebuild()` calls it with neither.
- **Stock.** `rpt.stock_close` and `rpt.stock_position_fact` (PROJECTION): a business date's position taken once,
  minutes after it ends, valued by INV's `valueBalanceLines` (the stock report's own), with the last movement the
  database had recorded (`inv.pub_movement.recorded_at`, migration 0390, additive). A close is a record of that moment
  and is never taken again (A-418).
- **FR-RPT-010.** The worker's `reporting-facts` job (00:20 Africa/Accra) takes yesterday's close, then compares the
  92 days ending yesterday: the sales facts with `ord.pub_completed_sale` by day, branch and channel (count and gross),
  and each close with the movement ledger up to its mark, line by line in quantity. A difference publishes
  `rpt.ProjectionDriftDetected` (both figures; the exception report's `PROJECTION_DRIFT`, abuse case 15) and an error
  log line; nothing is corrected. Value is not compared for past closes (BL-136).
- **Schedules.** `rpt.report_schedule` (MASTER) and `rpt.report_schedule_occurrence` (LEDGER, keyed by schedule and
  instant, written before anything else in the occurrence's transaction, so a scheduler firing twice collides). The
  worker's `report-schedules` job (every minute) runs each active schedule's latest occurrence due once: one
  `rpt.report_export_request` per recipient who may run and export the report then (`Reports.recipientScopeIn`), as
  that recipient's own export; `ReportExports` makes it as today, rechecks the permissions and, for a scheduled one,
  publishes `rpt.ScheduledReportReady` in the same transaction; NTF tells the recipient in the console (A-297). Bulk
  reports are not schedulable (no step-up). `listReportSchedules`, `createReportSchedule`, `updateReportSchedule`
  (`rpt.schedule.read`, `rpt.schedule.manage`; migrations 0392 and 0393).

## Consequences

- A void, a late offline sale and a completion on settlement each reach the facts, and a rebuild restores them from
  ORD's own view; the facts never restate ORD's rule of what a sale is.
- A drift is reported with both figures and stays visible until someone rebuilds; nothing is corrected silently.
- A scheduled file never holds more than its recipient could run themselves, and a recipient who left is skipped
  without breaking the schedule.
- Per-line sales, payments, receivables, livestock, deliveries and quotes facts in `rpt.md` stay unbuilt until a
  report reads them (A-417).
- Binds: `docs/data-model/rpt.md`, `docs/data-model/inv.md` (`pub_movement.recorded_at`), the RPT card in
  `docs/MODULE_BOUNDARIES.md`, `docs/API.md` (RPT), `docs/OPERATIONS.md` (jobs), `docs/runbooks/stock-balance-drift.md`.

## Verification

`src/modules/rpt/domain/facts.spec.ts` and `schedules.spec.ts` (100 percent); `test/integration/rpt/projection-drift.integration.spec.ts`
(the facts equal ORD's totals, a rebuild, the close valued as the stock report, a total changed by 1 pesewa and a stock
line by one unit reported and left, the exception item, the roles' reach); `test/integration/rpt/report-schedule.integration.spec.ts`
(once per occurrence with the scheduler firing twice, per-recipient exports and messages, a recipient who left, pause
and resume, every rule and every wrong role); `test/contract/b12c9/report-schedules.contract.spec.ts`.
