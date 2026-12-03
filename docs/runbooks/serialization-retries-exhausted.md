# Runbook: a write gives up after five serialization retries (500 INTERNAL)

Last reviewed: 2026-12-03. Last exercised: 2026-12-03, by B13 continued 2's local burst (35 of 50 simultaneous shift openings at one branch failed this way), on local Docker, not a server. Severity: Warning; Critical when it stops trading at a branch. Owner: the administrator, then the backend. Related: BL-145, BL-146, ADR-0005, `src/platform/database/unit-of-work.ts`, `docs/OPERATIONS.md` section 7 (serialization retries), `docs/runbooks/connection-pool-exhaustion.md`.

## Summary

Stock and ledger writes run at serializable isolation (ADR-0005). When two transactions read and write overlapping rows at the same time, PostgreSQL aborts one with SQLSTATE `40001` (or a deadlock, `40P01`), and the unit of work runs the whole operation again, up to **five attempts** with a growing random wait (`SERIALIZATION_RETRY_LIMIT`). Almost every conflict clears on the second attempt. When all five fail, the operation raises `SerializationRetriesExhaustedError`, which the API answers as 500 `INTERNAL` (BL-145: it should be a retryable 503).

**Nothing is half-written.** Each attempt is rolled back whole, so a failed operation left no stock movement, journal or number. The client may simply try again: every state-changing call carries an idempotency key, so a retry can never do it twice.

## Detection

- The serialization retries alert (more than 5 percent of writes for 10 minutes, Critical over 20 percent; OPERATIONS section 7).
- The API's log: `"level":"error"`, `"msg":"unexpected error"` with `"message":"gave up after 5 attempts on SQLSTATE 40001"` (or `40P01`) and the stack `SerializationRetriesExhaustedError`.
- The 5xx error-rate alert.
- Staff at one branch see "something went wrong" on the same action at the same moment.

## Symptoms

Many people do the same kind of write at one branch at the same instant: shift openings at the start of trade, sales on several tills at a rush (one branch's sale numbers are serial, BL-146), a stock count posted while sales run. Some of them fail; trying again a few seconds later works.

## Diagnosis (read-only first)

1. **How many, and which operation?** The error line carries the correlation id; the request's own line (`request completed`) carries its method and path:
   ```bash
   dc logs --no-log-prefix --since 1h $ACTIVE > /tmp/api-1h.log
   grep 'gave up after 5 attempts' /tmp/api-1h.log | grep -o '"correlationId":"[^"]*"' > /tmp/gave-up.ids
   wc -l < /tmp/gave-up.ids
   grep '"msg":"request completed"' /tmp/api-1h.log | grep -F -f /tmp/gave-up.ids | grep -o '"method":"[^"]*","path":"[^"]*"' | sort | uniq -c | sort -rn
   ```
   One path in one minute (for example `POST /v1/shifts`) is a burst on a shared row. A failed operation left no audit event (it rolled back), so the branch comes from the staff who reported it, or from the successful requests of the same path in that minute. Several paths over a long time is contention from something else: look at step 3. Delete the two files in `/tmp` when done (they hold no secret, but they are logs).
2. **Did the client retry and succeed?** For a counter or the console the idempotency key is replayed by the client; a second request with the same correlation's operation and a 2xx shortly after shows it went through. For the offline sync the queue retries on its own (`docs/OFFLINE_SYNC.md`).
3. **Is a long transaction widening every conflict?** As `hk_report`:
   ```bash
   dc exec postgres psql -U hk_report -d hakorem -c "SELECT pid, usename, now() - xact_start AS age, state, left(query, 120) FROM pg_stat_activity WHERE xact_start IS NOT NULL ORDER BY age DESC LIMIT 10;"
   ```
   A report or a script holding a transaction for minutes makes every serializable write more likely to conflict. Reports run on `hk_report` at read committed and should not; a script by hand is the usual cause.

## Containment

1. Ask the branch to stagger the action (open tills a few seconds apart; one person posts a stock count when the counter is quiet). A request that failed can simply be done again.
2. If diagnosis step 3 found a long transaction from a person's script, ask them to end it. Terminate it only if it is clearly idle in transaction for more than 60 seconds, with `pg_terminate_backend(pid)` by the administrator, logged in the incident log (`database-failover.md` section C).
3. Do **not** lower the isolation level, raise the retry limit or change a lock in production. Each is an ADR-0005 decision and a code change.

## Fix

1. There is nothing to repair in the data: every failed attempt rolled back. Check that by reading the operation the person meant to do (the shift list, the sale list): it is either there once or not at all.
2. Help the person do it again where it is not there.
3. Permanent fixes are BL-145 (answer 503 with `Retry-After`, so clients retry on their own, and find the shared read behind simultaneous shift openings) and BL-146 (a branch's serial sale numbers). Both are scheduled by the parent session and the owner.

## Verification

- `dc logs --no-log-prefix --since 15m $ACTIVE | grep -c 'gave up after 5 attempts'` is `0`.
- The serialization retries alert and the 5xx alert clear.
- The operations that failed are now present once each.

## Escalation

- More than 5 percent of writes failing for 30 minutes, or a branch unable to sell: Critical; call the owner and switch the branch's counters to offline (they queue and sync when it clears).
- A conflict that never clears for one operation (it fails at every quiet moment too) is a defect: capture the log lines and correlation ids for the backend.

## Evidence and follow-up

- Record the count, the route and the branch against BL-145 and BL-146 with the date, so the owner can weigh them against measured cases.
- If an operator terminated a session, the incident log has the pid, time, statement and reason.
