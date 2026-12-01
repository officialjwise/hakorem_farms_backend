-- 0384_inv_publish_goods_receipt_refs
-- B12 continued 7 (CR-018, the PURCHASES report, ADR-0011, ADR-0023): what a goods receipt is known by, beside
-- inv.pub_goods_receipt (unchanged): its own number, allocated on posting, and the supplier's delivery note.
-- Additive (lane rule): nothing of INV's changes.
--   inv.pub_goods_receipt_ref  receipt, its number, the supplier's delivery note reference
-- Data category: INTERNAL (DC-08).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW inv.pub_goods_receipt_ref AS
SELECT r.id AS goods_receipt_id, r.receipt_no, r.delivery_note_ref FROM inv.goods_receipt r;

GRANT SELECT ON inv.pub_goods_receipt_ref TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW inv.pub_goods_receipt_ref;
