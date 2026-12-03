# ADR-0117: No JIT compilation on the transactional connections; the reporting connection keeps the server default

- **Status:** Accepted (backend track, B13 continued 2; agreed with the coordinating session on 2026-12-03 before the change)
- **Date:** 2026-12-03
- **Session:** B13 continued 2
- **Deciders:** backend track
- **Amends:** none. It adds one connection setting to two pools and changes no query, result or schema.

## Context

The first local k6 counter-sale run (docs/OPERATIONS.md section 12) missed the write target badly. With 5 clerks the sale p95 was 1.76 s against 600 ms, and with one clerk alone every sale took 317 to 454 ms. PostgreSQL's slow-statement log named one statement in the stock ledger's issue path, about 185 ms on every sale. It is the negative-stock CTE that reads `mdm.location_stock_facts` twice. That function is a `SECURITY DEFINER` SQL function with its own `search_path`, so the planner cannot inline it and guesses 1,000 rows for it. The nested loop of two such guesses, with its sub-plans, was costed at **8,846,476**, far above `jit_above_cost` (100,000), so PostgreSQL JIT-compiled the statement every time it ran.

`EXPLAIN (ANALYZE)` of the statement with the parameters of a real sale:

| | JIT on (server default) | JIT off |
| --- | --- | --- |
| Plan cost | 8,846,476 | 8,846,476 |
| JIT time | 200 to 240 ms when warm; 1,194 ms on a cold connection (inlining 535, optimisation 284, emission 373) | none |
| Execution time | 243 ms when warm (6,972 ms on the cold connection) | **1.3 ms** |

The statement returns zero or one row. JIT pays only on long scans and aggregates, which is the reporting connection's work, never the short statements of a business transaction.

## Options considered

- **(a) Fix the estimate at its root**, with a `ROWS 1` on `mdm.location_stock_facts` or a rewrite. That is a migration on MDM, a shared module. Other functions of the same shape would each need the same fix, and any later one could bring the problem back. Parked as BL-143 for MDM's owner, not done here.
- **(b) Turn JIT off for the whole server** (`jit = off` in the PostgreSQL configuration). It would also take JIT away from the reporting connection, where the heavy reports (ADR-0023) can gain from it. It is also a server setting outside the repository's pools that every environment would have to repeat.
- **(c) Turn JIT off per pool**, on the connections that run business transactions. `createPool` takes `jit: false`, which adds `-c jit=off` to the session options, beside the time zone and the timeouts it already sets there. No pooler sits between the application and PostgreSQL (ADR-0005), so a session option holds for the connection's life.

## Decision

Option (c):

- `PG_POOL`, the application's transactional pool, and the audit sealer's pool (`createSealerPool`) are built with `jit: false`.
- The reporting pool (`REPORT_POOL`) and every pool built without the flag keep the server default.
- `test/integration/platform/database-pool.integration.spec.ts` proves each of these points, and proves that a statement costed above the threshold is compiled on a default pool and never on `PG_POOL`.

## Consequences

- One counter sale with one clerk drops from about 330 ms to about 140 ms. The k6 figures before and after are in docs/OPERATIONS.md section 12, marked local.
- The 1,000-row estimate remains. It still misleads the planner's join choices, though no longer its compile step (BL-143).
- Nothing changes for a report. A future pool for business transactions is built with `jit: false`, as these two are.
