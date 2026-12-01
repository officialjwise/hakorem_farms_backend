-- 0387_del_publish_deliveries
-- B12 continued 8 (FR-RPT-002, delivery performance, ADR-0011, ADR-0023, ADR-0106, A-413): each delivery as the
-- delivery performance report reads it: its branch, the driver it is (or was last) assigned to, its status, when it was
-- dispatched and delivered, and the slot it was booked for (the day and the time the slot ends, in Africa/Accra).
-- No customer, address or contact detail: the report needs none.
-- Additive (lane rule): nothing of DEL's changes.
--   del.pub_delivery  one row per delivery
-- Data category: INTERNAL (DC-08).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW del.pub_delivery AS
SELECT d.id AS delivery_id, d.branch_id, d.driver_id, d.status, d.dispatched_at, d.delivered_at,
       s.slot_date, s.ends_at AS slot_ends_at
  FROM del.delivery d
  LEFT JOIN del.delivery_slot s ON s.id = d.slot_id;

GRANT SELECT ON del.pub_delivery TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW del.pub_delivery;
