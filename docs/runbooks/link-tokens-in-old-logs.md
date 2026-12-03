# Runbook: customer link tokens in logs and traces from before B12g's fix (purge, restrict, revoke)

Last reviewed: 2026-12-03. Last exercised: never on a server; B13 deploy runs it once on each environment (DEPLOYMENT section 8, "Before production approval"). Severity: Warning (a confidentiality exposure, not an outage). Owner: the administrator, with the owner. Related: abuse case 75, A-404, BL-134, ADR-0119, `src/platform/logging/safe-path.ts`, `docs/OPERATIONS.md` section 5, `docs/runbooks/incident-response.md`.

## Summary

The shop's customer links carry a secret token in the path: order tracking (`/v1/shop/orders/track/trk_…`), receipts (`/v1/shop/receipts/…`), quotes (`/v1/shop/quotes/quo_…`, with `/accept` and `/decline`) and documents (`/v1/shop/documents/doc_…`). Until commit `5eb5d46` (*fix(platform): keep customer link tokens out of the request log and traces*, 2026-11-25, merged with B12g in PR #152 on 2026-12-01), the API's request log wrote the raw path and the server span's `url.path` did the same. So **any log or trace kept from an environment that ran an image built before PR #152** may hold live tokens. Whoever reads them can open that customer's order, receipt, quote or invoice, or accept or decline a quote (abuse case 75).

The proxy's access log never had the problem: `infra/caddy/Caddyfile` wrote none until BL-134's filtered one (ADR-0119).

The work is three things, in this order: find what holds tokens, purge it or restrict it, revoke the links it names that are still live.

## Detection

This is not an alert. It runs:

- once on each environment at B13 deploy (staging first, then production), before the first customer link is shared;
- again whenever an environment, a laptop log, a log archive or a tracing account is found that ran an image older than PR #152;
- inside `incident-response.md` whenever a log or trace store has been read by someone who should not have.

## Symptoms

None visible to a customer. A grep of an old log finds `trk_`, `rcp_`, `quo_`, `doc_` or a long path segment under `/v1/shop/`.

## Diagnosis (read-only first)

1. **Which environments ran an old image?** For each server, list the image SHAs it ran (`/opt/hakorem/state/<env>.current`, `.previous` and the release records). An image whose commit is not a descendant of `7229fb4` (the merge of PR #152) is old:
   ```bash
   git merge-base --is-ancestor 7229fb4 <image sha> && echo fixed || echo OLD
   ```
   Also count: CI runs (their logs are GitHub's, kept 90 days, and their end-to-end steps used invented tokens only), developer machines that ran `pnpm dev` against real customers (none should: no production data leaves production), and the tracing backend if `OTEL_EXPORTER_OTLP_ENDPOINT` was ever set.
2. **Where are its logs and traces?**
   - On the box: Docker's `json-file` logs of every `api-*` and `worker` container (`docker inspect --format '{{.LogPath}}' <container>`), about 250 MB each at most.
   - Off the box: the log archive bucket, `s3://<logs bucket>/YYYY/MM/DD/<container>.log.gz` (OPERATIONS section 5), 90 days.
   - Traces: the trace backend's project for that environment, if any.
3. **Do they hold tokens?** On the server as `deploy`, for the on-box logs (counts only; never print the tokens to a terminal that is recorded):
   ```bash
   for c in $(docker ps -a --format '{{.Names}}' | grep -E 'api-|worker'); do
     printf '%s ' "$c"; docker logs "$c" 2>&1 | grep -cE '/v1/shop/(orders/track|receipts|quotes|documents)/[^/ "?]+' ; done
   ```
   For the archive, the same `grep -cE` over `aws s3 cp s3://<logs bucket>/<day>/<container>.log.gz - | gunzip`, day by day up to the day the fixed image went live. A count of `0` everywhere ends the runbook: write that in the incident log.

## Containment

Restrict first, so nobody new reads the tokens while the rest is done:

1. Logs archive bucket: remove read access from every key and person except the administrator for the old days (the provider's bucket policy), and record the change.
2. Trace backend: restrict the old environment's project to the administrator, or delete the project's data for the window.
3. Never copy the matched lines anywhere else (no ticket, no chat, no email). The lines themselves are what is being contained.

## Fix

1. **Collect the token hashes, not the tokens.** On the server, as root, into a file readable only by root, for each store found in diagnosis step 3:
   ```bash
   umask 077
   docker logs <container> 2>&1 | grep -oE '/v1/shop/(orders/track|receipts|quotes|documents)/[^/ "?]+' \
     | awk -F/ '{print $6 == "" ? $5 : $6}' | sort -u > /root/link-tokens.txt     # one token per line
   while read -r t; do printf '%s' "$t" | sha256sum | cut -d' ' -f1; done < /root/link-tokens.txt | sort -u > /root/link-token-hashes.txt
   shred -u /root/link-tokens.txt
   wc -l /root/link-token-hashes.txt
   ```
   (`/v1/shop/orders/track/<token>` puts the token in field 6; the other three routes in field 5.) From here on only the hashes are handled; a hash cannot open a link.
2. **Find the live links among them.** As the database superuser over SSH (an event: write it in the incident log first, `docs/runbooks/README.md`; `hk_report` does not read these tables). Save this query as `/root/live-links.sql`:
   ```sql
   SELECT 'receipt' AS kind, l.order_document_id AS subject_id, l.id, l.expires_at FROM pos.receipt_link l JOIN leaked ON l.token_hash = leaked.h
     WHERE l.expires_at > now() AND NOT EXISTS (SELECT 1 FROM pos.receipt_link_revocation r WHERE r.receipt_link_id = l.id)
   UNION ALL SELECT 'receipt message', m.order_document_id, m.id, m.expires_at FROM pos.receipt_message_link m JOIN leaked ON m.token_hash = leaked.h WHERE m.expires_at > now()
   UNION ALL SELECT 'quote', q.quote_version_id, q.id, q.expires_at FROM quo.quote_link_token q JOIN leaked ON q.token_hash = leaked.h WHERE q.expires_at > now()
   UNION ALL SELECT 'tracking', t.sales_order_id, t.id, t.expires_at FROM ord.order_tracking_token t JOIN leaked ON t.token_hash = leaked.h WHERE t.expires_at > now()
   UNION ALL SELECT 'document', d.archived_document_id, d.id, d.expires_at FROM doc.document_link d JOIN leaked ON d.token_hash = leaked.h WHERE d.expires_at > now();
   ```
   Then run it with the hashes loaded into a temporary table of the same session (read only; nothing is changed):
   ```bash
   { echo 'CREATE TEMP TABLE leaked (h bytea PRIMARY KEY); INSERT INTO leaked VALUES'
     sed "s/.*/(decode('&', 'hex')),/" /root/link-token-hashes.txt | sed '$ s/,$/;/'
     cat /root/live-links.sql; } | dc exec -T postgres psql -U postgres -d hakorem
   ```
3. **Revoke what can be revoked, through the application** (each audited with the reason "token exposed in a log before the B12g fix"):
   - a **receipt** link (or its message link): `POST /v1/pos/sales/{id}/revoke-receipt-link` (`revokeReceiptLink`) for the counter sale whose document is `subject_id`, by a supervisor of the sale's branch;
   - a **quote** link: `POST /v1/quote-links/{id}/revoke` (`revokeQuoteLink`), by a holder of `quo.quote.issue`;
   - a **tracking** or **document** link has no revoke operation: it lapses at its own `expires_at` (at most 30 days). List them with their expiry in the incident log; if one matters to its customer before it lapses, the owner decides whether to tell the customer.
   Never update or delete a link row by hand.
4. **Purge.** After the revocations, delete the old logs that held tokens:
   - on the box, for a container that ran an old image and is still present: `docker rm` it when it is no longer the active colour (its log file goes with it); an active container is replaced by the next deploy;
   - off the box: delete the archive objects for the affected days (`aws s3 rm s3://<logs bucket>/<day>/<container>.log.gz`), after writing their names and SHA-256 in the incident log;
   - traces: delete the window in the trace backend.
   **This deletes evidence.** If `incident-response.md` is open for the same logs (someone may have read them on purpose), its evidence capture runs first and keeps one sealed copy, as that runbook says.
5. `shred -u /root/link-token-hashes.txt`.

## Verification

- Diagnosis step 3 gives `0` for every store still kept.
- The query in fix step 2 returns no `receipt` or `quote` row.
- Today's access log is clean: `docker logs --since 24h <caddy container> 2>&1 | grep -cE 'trk_|rcp_|quo_|doc_|hk_live_|hkdev_'` is `0` (ADR-0119's filter), and the same grep over the active API's log is `0`.

## Escalation

- Tokens found in a store someone outside the administrator could read (a shared log account, a vendor, a leaked archive): open `incident-response.md`. Under section 31 of the Data Protection Act the owner decides on notifying the Commission and the customers (COMPLIANCE section 5.2).
- More than 50 live links: tell the owner before revoking, because customers will find their links dead and call the shop.

## Evidence and follow-up

- The incident log holds: the environments and image SHAs checked, the counts, the number of hashes, every superuser statement, every revocation (kind, id, time, who), every object purged with its SHA-256, and the date this runbook was completed for that environment.
- Mark the step done for that environment in the B13 deploy report.
