-- 0385_mdm_publish_customer_list
-- B12 continued 7 (FR-RPT-005, SA-02, threat model abuse case 9): the customer list report reads the live customers
-- here. The view carries a phone number, so the report that reads it is an operational report (rpt.report.operational,
-- the Owner and the Manager), also needs mdm.customer.read, and every export of it is a bulk export: step-up, audited
-- with its row count, on the daily exception report (A-405). An anonymised or archived customer is left out.
-- Additive (lane rule): nothing of MDM's changes.
--   mdm.pub_customer_list  customer, public id, kind, name, phone, tier code
-- Data category: CONFIDENTIAL (DC-03): names and phone numbers; read only by the reporting role and the application.
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW mdm.pub_customer_list AS
SELECT c.id AS customer_id, c.public_id, c.kind, c.name, c.phone_e164, t.code AS tier_code
  FROM mdm.customer c
  JOIN mdm.customer_tier t ON t.id = c.tier_id
 WHERE c.deleted_at IS NULL AND c.status <> 'ANONYMISED';

GRANT SELECT ON mdm.pub_customer_list TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW mdm.pub_customer_list;
