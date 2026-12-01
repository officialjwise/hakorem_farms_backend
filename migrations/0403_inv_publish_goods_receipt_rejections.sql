-- 0403_inv_publish_goods_receipt_rejections
-- B12 continued 11 (CR-060 point 3, A-269, A-426, ADR-0110): what posted goods receipts rejected and why, in the base
-- unit, so the breakage report lists eggs received broken (they never entered stock, so they carry no cost).
--   inv.pub_goods_receipt_rejection   goods_receipt_id, branch_id, product_id, posted_at, qty_rejected (base unit),
--                                      rejection_reason_code: one row per posted line that rejected anything
-- Data category: INTERNAL (stock documents; no supplier, person or price).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW inv.pub_goods_receipt_rejection AS
SELECT r.id AS goods_receipt_id, r.branch_id, l.product_id, r.posted_at, l.qty_rejected, l.rejection_reason_code
  FROM inv.goods_receipt_line l
  JOIN inv.goods_receipt r ON r.id = l.goods_receipt_id
 WHERE r.status = 'POSTED' AND l.qty_rejected > 0;

GRANT SELECT ON inv.pub_goods_receipt_rejection TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW inv.pub_goods_receipt_rejection;
