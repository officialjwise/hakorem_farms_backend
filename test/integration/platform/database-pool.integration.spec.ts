import type pg from 'pg';
import pino from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../../src/platform/database/database-pool';
import { PG_POOL, REPORT_POOL } from '../../../src/platform/platform.module';
import { createSealerPool } from '../../../src/worker-app';
import { startTestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

let database: TestDatabase;

beforeAll(async () => {
  database = await createTestDatabase();
});

afterAll(async () => {
  await database.drop();
});

describe('the database pool', () => {
  it('survives PostgreSQL dropping an idle connection: it logs the loss and serves the next query', async () => {
    const lines: string[] = [];
    const logger = pino({ level: 'warn' }, { write: (line: string) => lines.push(line) });
    const pool = createPool({ connectionString: database.url('app'), applicationName: 'hakorem-pool-probe', max: 2, statementTimeoutMs: 5_000 }, logger);
    try {
      await pool.query('SELECT 1');
      // As a database restart or an administrator would: end every idle connection of this pool from the server.
      await database
        .pool('admin')
        .query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name = 'hakorem-pool-probe' AND pid <> pg_backend_pid()");
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(lines.some((line) => line.includes('idle database connection lost'))).toBe(true);
      const { rows } = await pool.query<{ ok: number }>('SELECT 1 AS ok');
      expect(rows[0]!.ok).toBe(1);
    } finally {
      await pool.end();
    }
  });

  it('runs the application and sealer pools without JIT, and leaves the reporting pool and any other pool at the server default (ADR-0117)', async () => {
    const api = await startTestApp(database);
    const sealer = createSealerPool({ DATABASE_URL_SEALER: database.url('sealer'), DB_STATEMENT_TIMEOUT_MS: 5_000 }, pino({ level: 'silent' }));
    // The plain pool's EXPLAIN is the first JIT use on its backend, which loads PostgreSQL's LLVM provider from disk:
    // about 20 ms warm on the suite's image, 4.1 s cold on a fresh postgres:17.6 container, and past 5 s while the whole
    // suite loaded the machine (local run of 2026-12-03). The probe checks the planner's decision, not its speed.
    const plain = createPool({ connectionString: database.url('app'), applicationName: 'hakorem-jit-probe', max: 1, statementTimeoutMs: 60_000 }, pino({ level: 'silent' }));
    const jitOf = async (pool: pg.Pool): Promise<string> => (await pool.query<{ jit: string }>('SHOW jit')).rows[0]!.jit;
    try {
      const serverDefault = (await database.pool('admin').query<{ setting: string }>("SELECT boot_val AS setting FROM pg_settings WHERE name = 'jit'")).rows[0]!.setting;
      expect(await jitOf(api.app.get<pg.Pool>(PG_POOL))).toBe('off');
      expect(await jitOf(sealer)).toBe('off');
      expect(await jitOf(api.app.get<pg.Pool>(REPORT_POOL))).toBe(serverDefault);
      expect(await jitOf(plain)).toBe(serverDefault);
      // A statement the planner costs above jit_above_cost (set-returning functions it guesses at 1000 rows each, as it
      // guesses the stock ledger's location facts): planned for JIT on a default pool, never on the application's pool.
      // A plain EXPLAIN shows the planner's JIT decision without compiling. EXPLAIN (ANALYZE) compiled it (about 0.5 s
      // idle) and ran past the probe's 5 s statement timeout while the whole suite loaded the machine (B13 continued 3).
      const sql = `EXPLAIN SELECT count(*) FROM generate_series(1, (SELECT 2)) a CROSS JOIN generate_series(1, (SELECT 2)) b
                     CROSS JOIN generate_series(1, (SELECT 2)) c WHERE a <> b`;
      const plan = async (pool: pg.Pool): Promise<string> => (await pool.query<{ 'QUERY PLAN': string }>(sql)).rows.map((row) => row['QUERY PLAN']).join('\n');
      if (serverDefault === 'on') expect(await plan(plain)).toMatch(/JIT:/);
      expect(await plan(api.app.get<pg.Pool>(PG_POOL))).not.toMatch(/JIT:/);
    } finally {
      await sealer.end();
      await plain.end();
      await api.close();
    }
  });
});
