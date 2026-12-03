# Runbook: a TLS certificate does not renew

Last reviewed: 2026-12-03. Last exercised: never; walk through it at the first quarterly drill after launch. Severity: Warning at 14 days to expiry, Critical at 5 days. Owner: the administrator. Related: ADR-0025, ADR-0119, `docs/DEPLOYMENT.md` sections 5.1 and 10, `docs/OPERATIONS.md` section 7 (certificate expiry).

## Summary

Caddy obtains and renews the certificates of the apex, `www.`, `app.`, `api.` and the investor portal's host from Let's Encrypt by itself, about 30 days before expiry, with no cron job. A renewal fails when Let's Encrypt cannot reach the server on port 80 or 443 for its challenge, when DNS no longer points at the server, when the CAA record names another issuer, or when the server hit Let's Encrypt's rate limit. If nothing is done, browsers refuse the site on the day the certificate expires: the shop, the console, the investor portal and the API all stop for customers and staff (the counter continues offline).

## Detection

- The certificate expiry alert (OPERATIONS section 7): warning under 14 days, critical under 5.
- The external availability probe failing on TLS.

## Symptoms

Before expiry, none. After, browsers show a certificate error; the console's offline banner appears; payment webhooks fail (the provider retries).

## Diagnosis (read-only first)

1. **Which host, how long left?** From any machine:
   ```bash
   for h in hakoremfarms.com www.hakoremfarms.com app.hakoremfarms.com api.hakoremfarms.com <investor portal host>; do
     printf '%s ' "$h"; echo | openssl s_client -servername "$h" -connect "$h:443" 2>/dev/null | openssl x509 -noout -enddate; done
   ```
2. **What does Caddy say?** On the server: `docker logs --since 72h <caddy container> 2>&1 | grep -iE 'obtain|renew|challenge|acme' | tail -50`. The error names the cause: `connection refused` or a timeout (ports), `NXDOMAIN` or a wrong address (DNS), `CAA` (the record), `rateLimited` (too many attempts).
3. **Ports and DNS.** `sudo ufw status` shows 80 and 443 allowed; `dig +short A <host>` and `dig +short CAA hakoremfarms.com` match DEPLOYMENT section 10.

## Containment

Nothing is harmed until expiry. Do not delete Caddy's data volume to "force" a renewal: it holds the account and the current certificates, and re-issuing all hosts at once can hit the rate limit.

## Fix

1. Ports closed: `sudo ufw allow 80/tcp && sudo ufw allow 443/tcp` (section 11.4 is the reference list; record any change).
2. DNS wrong: correct the record at the registrar (DEPLOYMENT section 10) and wait for its TTL.
3. CAA wrong: restore `0 issue "letsencrypt.org"`.
4. Rate limited: wait for the window named in the error; do not retry in a loop.
5. Then let Caddy retry by itself, or reload it: `docker exec <caddy container> caddy reload --config /etc/caddy/Caddyfile`. A reload that is refused leaves the old configuration serving; see `failed-deploy.md` (Caddy reload).

## Verification

Diagnosis step 1 shows a new end date about 90 days ahead for every host; the alert clears.

## Escalation

Under 5 days left and the cause not found: call the owner and the hosting provider's support. Under 48 hours: the administrator may obtain a certificate by hand on the server with Caddy's own tooling only after the owner agrees, and records it in the incident log.

## Evidence and follow-up

Record the cause and the dates in the incident log; if DNS or the firewall changed without a record, open `incident-response.md`.
