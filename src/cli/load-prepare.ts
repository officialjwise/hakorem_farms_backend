import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import pg from 'pg';
import { z } from 'zod';
import { AppModule } from '../app.module';
import { loadConfig, parseEnvironment, postgresUrl } from '../platform/config/app-config';
import { createLogger } from '../platform/logging/logger';
import { NestPinoLogger } from '../platform/logging/nest-logger';
import { prepareLoadRun } from '../seed/load-prepare';
import { runCli } from './run-cli';

class LoadRefusedError extends Error {
  constructor(reason: string) {
    super(`refused: ${reason}`);
    this.name = 'LoadRefusedError';
  }
}

/** A load run raises the rate limits and adds people: only on a developer's or CI's own database, never staging. */
const LOADABLE_DATABASES: ReadonlySet<string> = new Set(['development', 'test']);

const schema = z.object({
  APP_ENV: z.enum(['development', 'test', 'staging', 'production']),
  SEED_ALLOWED: z.enum(['true', 'false']).default('false'),
  DATABASE_URL_APP: postgresUrl,
  SEED_STAFF_PASSWORD: z.string().min(12),
});

/**
 * `pnpm load:prepare -- --clerks=50`: readies the seeded farm's test branch for a local k6 run (src/seed/load-prepare.ts,
 * docs/TEST_STRATEGY.md section 13.1). Refuses production and staging three ways, as `pnpm db:seed` does.
 */
runCli('load:prepare', async () => {
  const env = parseEnvironment(schema, process.env);
  if (env.APP_ENV !== 'development' && env.APP_ENV !== 'test') throw new LoadRefusedError(`APP_ENV is ${env.APP_ENV}`);
  if (env.SEED_ALLOWED !== 'true') throw new LoadRefusedError('SEED_ALLOWED is not true');
  const argument = process.argv.slice(2).find((arg) => arg.startsWith('--clerks='));
  const clerks = argument === undefined ? 50 : Number(argument.slice('--clerks='.length));
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL_APP, application_name: 'hakorem-load-prepare', max: 1 });
  try {
    const marker = await pool.query<{ environment: string | null }>("SELECT current_setting('hk.environment', true) AS environment");
    const databaseEnvironment = marker.rows[0]?.environment ?? null;
    if (databaseEnvironment === null || !LOADABLE_DATABASES.has(databaseEnvironment)) {
      throw new LoadRefusedError(`the database is marked ${databaseEnvironment ?? 'with no environment'}`);
    }
  } finally {
    await pool.end();
  }
  const manifest = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as { version: string };
  const config = loadConfig(process.env, manifest.version);
  const logger = createLogger({ level: 'warn', service: 'hakorem-load-prepare', version: config.version });
  const app = await NestFactory.createApplicationContext(AppModule.forRoot(config, logger), { logger: new NestPinoLogger(logger), abortOnError: false });
  try {
    const result = await prepareLoadRun(app, { clerks, staffPassword: env.SEED_STAFF_PASSWORD });
    process.stdout.write(`load:prepare: ${result.clerks} clerks and tills at the test branch; ${result.records} records written\n`);
  } finally {
    await app.close();
  }
});
