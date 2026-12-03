# Runbook: the API's connection pool runs dry (a setting falls back to its default)

Last reviewed: 2026-12-03. Last exercised: 2026-12-03, by B13 continued 2's local burst of 50 shift openings at one branch (OPERATIONS section 12.1), on local Docker, not a server. Severity: Warning; Critical when it lasts more than 10 minutes or a cashier cannot open a shift. Owner: the administrator. Related: BL-144, ADR-0005, ADR-0024, ADR-0117, `docs/OPERATIONS.md` sections 3.2 and 7, `docs/runbooks/database-failover.md` section C (the database's own connections), `docs/runbooks/serialization-retries-exhausted.md` (the same burst's other failure).

## Summary

Each API process has one pool of `DB_POOL_MAX` connections (20) to PostgreSQL as `hk_app`. A business operation holds one connection for its whole transaction. Some reads made inside that transaction take a **second** connection from the same pool instead of reusing the transaction's: today `Settings.read` does (BL-144). When most of the pool is held by transactions that each wait for a second connection, the waiters time out after 5 seconds:

- a setting read gives up and **uses the setting's default**, with a warning, so the operation carries on with a value nobody chose (for example the offline clock tolerance or a till's limit);
- any other query that needs a connection fails, and the request answers 500 `INTERNAL`.

Nothing is written wrong by the pool running dry: each operation is one transaction, and a failed one leaves nothing behind. The risk is an operation that ran on a default instead of the configured value, and staff who cannot work for a few seconds or minutes. This is a different thing from PostgreSQL refusing connections (`max_connections`), which is `database-failover.md` section C.

## Detection

- The API's log carries `"msg":"setting could not be read; using its default"` with `"err":{"message":"timeout exceeded when trying to connect"}` and the setting's `key`.
- The HTTP error rate alert (5xx over 1 percent for 5 minutes) and the p95 latency alerts (OPERATIONS section 7) fire with it.
- The health endpoint's `database` item may stay `OK`: the database is fine; the API's pool is what is empty.
- Staff report many people starting at once failing together: shift openings at the start of the day at one branch, a rush of sign-ins.

## Symptoms

Several cashiers press "open shift" within a few seconds of each other; some wait about 5 seconds and then see an error, or a shift opens with a default tolerance. The console is slow for everyone on that API process for the same minute.

## Diagnosis (read-only first)

On the server as `deploy`, with the conventions of `docs/runbooks/README.md` (`dc`, `$ACTIVE`).

1. **Is it the pool, not the database?**
   ```bash
   dc logs --no-log-prefix --since 30m $ACTIVE | grep -c 'setting could not be read; using its default'
   dc logs --no-log-prefix --since 30m $ACTIVE | grep 'timeout exceeded when trying to connect' | head -3
   ```
   Any count above 0 with the timeout message is the pool. A refusal such as `too many clients already` is the database's own limit: go to `database-failover.md` section C.
2. **Which settings fell back, and when?** The key and the correlation id are on each line:
   ```bash
   dc logs --no-log-prefix --since 2h $ACTIVE | grep 'setting could not be read' | grep -o '"time":"[^"]*"\|"key":"[^"]*"\|"correlationId":"[^"]*"' | paste - - - | sort | uniq -c | head -50
   ```
3. **What held the connections?** As the read-only `hk_report` role:
   ```bash
   dc exec postgres psql -U hk_report -d hakorem -c "SELECT application_name, state, count(*), max(now() - xact_start) AS longest FROM pg_stat_activity WHERE usename = 'hk_app' GROUP BY 1,2 ORDER BY 3 DESC;"
   ```
   About 20 connections per API process in `idle in transaction` or `active` at the burst, then falling back, is a burst. Connections held for minutes is a stuck handler: `database-failover.md` section C.
4. **Was it a burst?** Count the shift openings (`POST /v1/shifts`) per minute:
   ```bash
   dc logs --no-log-prefix --since 30m $ACTIVE | grep '"msg":"request completed"' | grep '"method":"POST","path":"/v1/shifts"' | grep -o '"time":"[^:]*:[0-9]*' | sort | uniq -c | sort -rn | head
   ```
   Tens in one minute at the start of trade is the burst B13 continued 2 measured.

## Containment

1. Ask the branch to open shifts one till at a time, a few seconds apart. B13 continued 2 found that openings spread over 30 seconds never ran the pool dry (A-459).
2. Do **not** raise `DB_POOL_MAX` on the spot: every connection costs PostgreSQL memory, and `max_connections` is shared by both colours of the API, the worker and the reporting role during a deploy. A change goes through `docs/OPERATIONS.md` section 3.2 and a deploy, with the arithmetic written down.

## Fix

1. **Find the operations that ran on a default.** For each correlation id from diagnosis step 2, find its audit event (`GET /v1/audit/events?from=<a minute before>&to=<a minute after>`, matching the `correlationId`) and the operation it belongs to. Look at the setting's configured value (`GET /v1/admin/settings`) against its default in `src/modules/aud/domain/setting-catalogue.ts`. If they are the same, nothing is wrong.
2. **When they differ**, decide with the manager whether the result is acceptable (for example a shift opened with the default clock tolerance is still a correctly opened shift). If it is not, correct it through the application the usual way (close and reopen the shift; void and redo a sale through maker-checker). Never edit a row.
3. **Permanent fix:** BL-144 (read settings on the transaction's own connection, or keep a reserve). It changes the platform, so it is scheduled by the parent session, not done during an incident.

## Verification

- The warning stops: `dc logs --no-log-prefix --since 10m $ACTIVE | grep -c 'setting could not be read'` is `0`.
- The 5xx rate and the latency alerts clear.
- A test shift opening at the branch works first time.

## Escalation

- If staff at more than one branch cannot open shifts for more than 10 minutes: Critical. Call the owner; the counter can keep trading offline meanwhile (`docs/OFFLINE_SYNC.md`).
- If the pool runs dry without a burst (diagnosis step 4 shows nothing unusual), treat it as a slow query or a leak: `database-failover.md` section C, then the defect to the backend.

## Evidence and follow-up

- Keep the log extract with the warnings and their correlation ids in the incident log (`docs/runbooks/README.md`) when any operation ran on a different value than the configured one.
- Add the date, the branch and the count to BL-144, so the owner can weigh its priority against measured cases.
