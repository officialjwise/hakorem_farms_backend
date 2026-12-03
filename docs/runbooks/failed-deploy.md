# Runbook: a deploy fails (migration, smoke gate, Caddy reload or the five-minute watch)

Last reviewed: 2026-12-03. Last exercised: never on a server; B13 deploy's verification ("a deploy with a deliberately failing smoke test leaves the old version serving and exits non-zero", ADR-0025) exercises the smoke-gate case on staging. Severity: Warning when the old version still serves (the usual case); Critical when nothing serves. Owner: the administrator who ran or approved the deploy. Related: ADR-0025, ADR-0119, `docs/DEPLOYMENT.md` sections 4, 5 and 7, `docs/runbooks/database-failover.md`.

## Summary

The deploy (DEPLOYMENT section 5) is built so that a failure at any step leaves the previous version serving: migrations are backward compatible, the new API starts beside the old one, the smoke suite runs against it on the internal route before any traffic moves, and the five-minute watch rolls back by itself. This runbook is for the person who sees the job go red. Recovery targets: RTO 4 hours, RPO 15 minutes; a failed deploy should cost minutes, never data.

## Detection

- The deploy job in GitHub Actions exits non-zero, at one of: the migration step, the health wait, the smoke gate, `caddy reload`, or the watch (automatic rollback).
- The external availability probe or the 5xx alert, if anything did reach customers.

## Symptoms

Usually none for customers. The release is not promoted; `/opt/hakorem/state/<env>.current` still names the previous SHA.

## Diagnosis (read-only first)

1. **Which step failed?** Read the job's log in GitHub Actions; the step name says it.
2. **What is serving now?**
   ```bash
   cat /opt/hakorem/state/production.active /opt/hakorem/state/production.current
   curl -s https://api.hakoremfarms.com/v1/health | head -c 2000
   dc ps
   ```
   `health` answers `OK` (or `DEGRADED` for a known reason) with the previous version: customers are unaffected, carry on calmly. Nothing answers: go to "Nothing serves" below first.
3. **By step:**
   - **Migration.** `dc logs --since 1h migrate` (the one-shot container's output). A `lock_timeout` means a long transaction held a table: retry at the next window. A constraint or a syntax error is a defect in the release. The migration ran in its own transaction, so a failed file left nothing half-applied; confirm with `SELECT version, name FROM migration.applied_migration ORDER BY version DESC LIMIT 5;` as the superuser (an incident-log entry).
   - **Health wait.** `dc logs --since 15m api-<idle colour>`: a missing variable (the config check names it), a refused database role, an image that does not start.
   - **Smoke gate.** The job prints the failing step of `pnpm test:smoke`. A smoke failure means the new version is wrong, or the test branch's fixtures are (`docs/DEPLOYMENT.md` section 5.2: the smoke users, `SMK1`, its stock, 30 seconds between two runs).
   - **Caddy reload.** `docker logs --since 15m <caddy container>`. Caddy refuses a configuration it cannot load and keeps the old one, so traffic still goes to the old colour. A Caddyfile change that reached a server without passing `pnpm check:caddy` in CI is itself the defect (ADR-0119).
   - **Watch.** The job names the reason (health `DOWN`, 5xx above 5 percent, a container exit) and has already rolled back (DEPLOYMENT section 7.1).

## Containment

- Do not retry the deploy to see whether it passes. A failure is a finding.
- Do not run `pnpm db:rollback` on production (DEPLOYMENT section 7.3).
- If the idle colour is still running with the failed image, stop it: `dc stop api-<idle colour>` (it takes no traffic; its log stays with the container until it is removed).

## Fix

1. **Migration failed:** if a lock timeout, re-run at the next window after checking for long transactions (`database-failover.md` section C). Otherwise the fix is a new release with the migration's documented forward fix, through the whole pipeline.
2. **Health, smoke or Caddy failed:** open a defect with the job link and the correlation ids from the smoke output. The fix ships as a new release through staging. If only the smoke fixtures were wrong, repair them through the application on the test branch (DEPLOYMENT section 5.2), never by editing rows.
3. **Watch rolled back:** confirm the rollback finished (diagnosis step 2), then as for 2.
4. **Nothing serves** (both colours down, or Caddy down): run the rollback, `deploy production rollback` (DEPLOYMENT section 7.2). If Caddy itself is down, `dc up -d caddy` with the last known good Caddyfile from the previous release. If the database is down, `database-failover.md`.

## Verification

- `GET /v1/health` is `OK`; `/opt/hakorem/state/production.current` names the version you expect.
- The smoke suite passes against the serving version: `pnpm test:smoke -- --base-url=https://api.hakoremfarms.com` from the deploy job's runner.
- The 5xx rate and latency match the hour before.

## Escalation

- Nothing serves for more than 15 minutes: Critical; call the owner. The counters keep trading offline (`docs/OFFLINE_SYNC.md`).
- A migration failed part-way on a database that cannot be restored to the point before it (the backup checks in DEPLOYMENT section 4.2 should make this impossible): stop, call the owner, `restore-from-backup.md`.

## Evidence and follow-up

- The job log, the failed image SHA, the step and the reason go in the release record; if anything reached customers, in the incident log too.
- A failure that the pipeline should have caught earlier (a Caddyfile, a missing variable) gets a CI check in the fix's pull request.
