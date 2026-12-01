-- 0400_mdm_publish_product_units
-- B12 continued 11 (CR-060, ADR-0047, ADR-0110): each product's base unit and the live units it converts from, for the
-- egg reports on the reporting connection (eggs counted in the base unit `EGG`, a crate at its own exact factor).
--   mdm.pub_product_unit   product_id, base_uom, uom, numerator, denominator: one row for the base unit itself (1/1)
--                          and one per live conversion into the base (`product_uom_conversion`, not deleted); the
--                          same factors as mdm.uom_to_base and MasterDataRefs.toBaseIn
-- Data category: INTERNAL (DC-08): reference data.
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW mdm.pub_product_unit AS
SELECT p.id AS product_id, p.base_uom, p.base_uom AS uom, 1::bigint AS numerator, 1::bigint AS denominator
  FROM mdm.product p
UNION ALL
SELECT c.product_id, p.base_uom, c.from_uom, c.numerator, c.denominator
  FROM mdm.product_uom_conversion c
  JOIN mdm.product p ON p.id = c.product_id
 WHERE c.to_uom = p.base_uom AND c.from_uom <> p.base_uom AND c.deleted_at IS NULL;

GRANT SELECT ON mdm.pub_product_unit TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW mdm.pub_product_unit;
