-- 0415_inv_publish_stock_exception_people
-- B13 continued (the abuse-case sweep, FR-RPT-007, ADR-0103, A-450): inventory's stock exception queue names the person
-- behind an exception no movement raised, and the value a transfer's shortfall holds, so the daily exception report
-- can name them (abuse cases 20 and 25). Two columns are added at the end of `inv.pub_stock_exception`; every existing
-- column answers as before.
--   raised_by           the receiver of a transfer whose shortfall it is (TRANSFER_VARIANCE), or the person whose
--                       temperature reading found the excursion (TEMPERATURE_EXCURSION); NULL for the rest, whose person
--                       is the actor of the movement that raised it (`actor_id`, unchanged)
--   held_value_pesewas  the value a transfer's shortfall holds in transit (ADR-0048), as the receipt recorded it
-- Data category: INTERNAL: stock facts; people as ids only.
-- Rollback: tested (`pnpm db:rollback`): the view as 0371 made it.

-- migrate:up
CREATE OR REPLACE VIEW inv.pub_stock_exception AS
SELECT e.id, e.kind, e.branch_id, e.product_id, e.stock_unit_id, e.location_id, e.movement_id, e.source_document_id,
       e.qty, e.raised_at, e.status, m.actor_id,
       CASE e.kind
         WHEN 'TRANSFER_VARIANCE' THEN (SELECT t.received_by FROM inv.stock_transfer t WHERE t.id = e.source_document_id)
         WHEN 'TEMPERATURE_EXCURSION' THEN (SELECT r.actor_id FROM inv.temperature_reading r WHERE r.excursion_document_id = e.source_document_id LIMIT 1)
       END AS raised_by,
       CASE WHEN e.kind = 'TRANSFER_VARIANCE' AND e.details ? 'heldValuePesewas' THEN (e.details->>'heldValuePesewas')::bigint END AS held_value_pesewas
  FROM inv.stock_exception e
  LEFT JOIN inv.stock_movement m ON m.id = e.movement_id;

REVOKE ALL ON inv.pub_stock_exception FROM PUBLIC;
GRANT SELECT ON inv.pub_stock_exception TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW inv.pub_stock_exception;
CREATE VIEW inv.pub_stock_exception AS
SELECT e.id, e.kind, e.branch_id, e.product_id, e.stock_unit_id, e.location_id, e.movement_id, e.source_document_id,
       e.qty, e.raised_at, e.status, m.actor_id
  FROM inv.stock_exception e
  LEFT JOIN inv.stock_movement m ON m.id = e.movement_id;

REVOKE ALL ON inv.pub_stock_exception FROM PUBLIC;
GRANT SELECT ON inv.pub_stock_exception TO hk_app, hk_worker, hk_report;
