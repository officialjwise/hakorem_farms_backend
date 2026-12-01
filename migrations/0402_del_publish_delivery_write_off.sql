-- 0402_del_publish_delivery_write_off
-- B12 continued 11 (CR-060 point 3, FR-DEL-011, A-360, A-426, ADR-0110): which stock adjustments wrote off the goods of
-- a failed delivery from the van, so the breakage report names eggs rejected at the door.
--   del.pub_delivery_write_off   write_off_document_id, branch_id: the posted adjustment of each WRITTEN_OFF delivery
-- Data category: INTERNAL (stock documents; no address, contact or person).
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW del.pub_delivery_write_off AS
SELECT d.write_off_document_id, d.branch_id FROM del.delivery d WHERE d.write_off_document_id IS NOT NULL;

GRANT SELECT ON del.pub_delivery_write_off TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW del.pub_delivery_write_off;
