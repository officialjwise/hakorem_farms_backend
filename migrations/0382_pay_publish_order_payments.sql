-- 0382_pay_publish_order_payments
-- B12 continued 7 (FR-RPT-003, CR-018, ADR-0011, ADR-0023): the payments an order was paid with, for the sales report
-- by payment method. A payment counts for an order when it names the order, or when a till took a provider payment
-- for the sale afterwards (pay.payment_order_link, B09b continued 1c). Only a cleared payment that is not itself a
-- reversal; a reversed payment is REVERSED and drops out. Additive (lane rule): nothing of PAY's changes.
--   pay.pub_order_payment  order, payment, method, its kind, amount and amount refunded, when received
-- Data category: CONFIDENTIAL (DC-09): ids and amounts only; no payer detail.
-- Rollback: tested (`pnpm db:rollback`).

-- migrate:up
CREATE VIEW pay.pub_order_payment AS
SELECT COALESCE(p.order_document_id, l.order_document_id) AS order_id, p.id AS payment_id, p.payment_method_id, p.method_kind,
       p.amount_pesewas, p.refunded_pesewas, p.received_at
  FROM pay.payment p
  LEFT JOIN pay.payment_order_link l ON l.payment_id = p.id
 WHERE p.status = 'CLEARED' AND p.reverses_payment_id IS NULL AND COALESCE(p.order_document_id, l.order_document_id) IS NOT NULL;

GRANT SELECT ON pay.pub_order_payment TO hk_app, hk_worker, hk_report;

-- migrate:down
DROP VIEW pay.pub_order_payment;
