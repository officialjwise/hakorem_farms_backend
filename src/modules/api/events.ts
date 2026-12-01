/*
 * API's published events (docs/DOMAIN_MODEL.md section 5). Types only. Integrations and their keys publish none: every
 * change is audited (IAM's `API_KEY_ISSUED`, `API_KEY_REVOKED`, `API_SCOPE_SET`, `API_SCOPE_REFUSED`; API's integration
 * rows), and the daily exception report reads those audit rows (ADR-0112). Webhook deliveries arrive in B12 continued 14.
 */
export {};
