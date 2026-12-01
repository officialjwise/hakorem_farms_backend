-- 0401_ord_publish_pick_breakage
-- B12 continued 11 (CR-060 point 3, A-370, A-426, ADR-0110): which stock adjustments wrote off eggs found broken at
-- picking, so the breakage report tells them from eggs broken in store (both carry a STOCK_ADJUSTMENT reason).
--   ord.pub_pick_breakage   stock_adjustment_id, branch_id: the adjustment each pick breakage raised
-- Data category: INTERNAL (stock documents; no personal data).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW ord.pub_pick_breakage AS
SELECT b.stock_adjustment_id, b.branch_id FROM ord.pick_breakage b;

GRANT SELECT ON ord.pub_pick_breakage TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW ord.pub_pick_breakage;
