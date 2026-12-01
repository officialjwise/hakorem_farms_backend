-- 0398_mdm_publish_tax_levies
-- B12 continued 10 (CR-061, ADR-0020, ADR-0109): the levies in the order a return is filed (VAT, NHIL, GETFund), for the
-- VAT return on the reporting connection; a removed levy is published as inactive, so a period it still has figures in
-- lists it.
-- Data category: INTERNAL (DC-08): reference data.
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW mdm.pub_tax_levy AS
SELECT l.id, l.code, l.name, l.sort_order, (l.deleted_at IS NULL) AS is_active
  FROM mdm.tax_levy l;

GRANT SELECT ON mdm.pub_tax_levy TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW mdm.pub_tax_levy;
