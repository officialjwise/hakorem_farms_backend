-- 0383_pur_publish_supplier_invoices
-- B12 continued 7 (CR-018, the PURCHASES report, ADR-0011, ADR-0023): the supplier invoices and credit notes, for the
-- purchases report. Additive (lane rule): nothing of PUR's changes.
--   pur.pub_supplier_invoice  invoice, kind, status, branch, supplier, the supplier's own number, its tax date, and its
--                             net, tax and gross amounts
-- Data category: CONFIDENTIAL (DC-09): ids, numbers and amounts only.
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW pur.pub_supplier_invoice AS
SELECT i.id AS supplier_invoice_id, i.kind, i.status, i.branch_id, i.supplier_id, i.supplier_invoice_no, i.invoice_date,
       i.net_pesewas, i.tax_pesewas, i.gross_pesewas
  FROM pur.supplier_invoice i;

GRANT SELECT ON pur.pub_supplier_invoice TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW pur.pub_supplier_invoice;
