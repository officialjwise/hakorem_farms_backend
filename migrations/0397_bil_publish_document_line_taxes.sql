-- 0397_bil_publish_document_line_taxes
-- B12 continued 10 (CR-061, ADR-0020, ADR-0109): each levy row of an issued invoice, receipt, credit note or debit note
-- line, as the VAT return reads it for the taxable base, the rate charged and the treatment (standard, zero-rated,
-- exempt, out of scope). The customer is not published here.
-- Data category: CONFIDENTIAL (DC-09): trading figures.
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW bil.pub_document_line_tax AS
SELECT t.billing_document_line_id AS line_id, d.id AS document_id, d.kind, d.branch_id, d.issue_date,
       t.levy_id, t.levy_code, t.treatment, t.rate_percent, t.base_pesewas, t.amount_pesewas
  FROM bil.billing_document_line_tax t
  JOIN bil.billing_document_line l ON l.id = t.billing_document_line_id
  JOIN bil.billing_document d ON d.id = l.billing_document_id
 WHERE d.status = 'ISSUED' AND d.kind IN ('INVOICE', 'RECEIPT', 'CREDIT_NOTE', 'DEBIT_NOTE');

GRANT SELECT ON bil.pub_document_line_tax TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW bil.pub_document_line_tax;
