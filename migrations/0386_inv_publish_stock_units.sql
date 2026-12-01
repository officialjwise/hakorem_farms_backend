-- 0386_inv_publish_stock_units
-- B12 continued 8 (FR-RPT-002, ADR-0011, ADR-0023, ADR-0106, A-411): what the stock reports need to know of a stock
-- unit, beside inv.pub_stock_on_hand and inv.pub_stock_value (unchanged): its product, tracking, the branch whose cost
-- pool it shares, its identifier (tag, batch or lot number), its status, its production and expiry dates, and when its
-- first movement took place (a lot bought in has no production date: its age counts from then).
-- Additive (lane rule): nothing of INV's changes.
--   inv.pub_stock_unit  one row per stock unit not deleted
-- Data category: INTERNAL (DC-08).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW inv.pub_stock_unit AS
SELECT u.id AS stock_unit_id, u.product_id, u.tracking, u.branch_id, u.identifier, u.status, u.produced_on, u.expires_on,
       (SELECT min(m.occurred_at) FROM inv.stock_movement m WHERE m.stock_unit_id = u.id) AS first_movement_at
  FROM inv.stock_unit u
 WHERE u.deleted_at IS NULL;

GRANT SELECT ON inv.pub_stock_unit TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW inv.pub_stock_unit;
