-- 0390_inv_publish_movement_recorded_at
-- B12 continued 9 (FR-RPT-010, ADR-0108, A-417): inventory publishes when each movement was recorded, added only.
--   inv.pub_movement   gains, at its end, recorded_at: the time the database wrote the movement. RPT's daily stock
--                      position notes the last one it saw, and the nightly comparison sums the movement ledger up to
--                      it, so a past day's quantities are checked against the ledger as it stood when they were taken
--                      (an offline sale written later with an earlier occurred_at does not move a past close).
-- No column, rule or movement type changes; the view keeps every column it had, in order.
-- Data category: INTERNAL (DC-13): stock and cost, no personal data.
-- Rollback: tested (`pnpm db:rollback`), always safe: the view is put back as 0363 left it, writing nothing.

-- migrate:up
CREATE OR REPLACE VIEW inv.pub_movement AS
SELECT m.id, m.movement_type, m.product_id, m.stock_unit_id, m.branch_id, m.from_location_id, m.to_location_id, m.qty_base,
       m.weight_kg, m.weight_source, m.value_pesewas, m.source_document_id, m.reverses_movement_id, m.occurred_at,
       m.cost_element, m.reason_code, m.source_line_ref, m.returns_movement_id, m.actor_id, m.recorded_at
  FROM inv.stock_movement m;

-- migrate:down
DROP VIEW inv.pub_movement;
CREATE VIEW inv.pub_movement AS
SELECT m.id, m.movement_type, m.product_id, m.stock_unit_id, m.branch_id, m.from_location_id, m.to_location_id, m.qty_base,
       m.weight_kg, m.weight_source, m.value_pesewas, m.source_document_id, m.reverses_movement_id, m.occurred_at,
       m.cost_element, m.reason_code, m.source_line_ref, m.returns_movement_id, m.actor_id
  FROM inv.stock_movement m;
GRANT SELECT ON inv.pub_movement TO hk_app, hk_worker, hk_report;
