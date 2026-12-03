import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { SMOKE_REQUIRED } from '../test/smoke/smoke-client';

/**
 * `pnpm test:smoke -- --base-url=https://api.staging.hakoremfarms.com`: the smoke suite against a deployed
 * environment (docs/TEST_STRATEGY.md section 3.5). Refuses to run without a base URL or without both smoke users; the
 * exit code drives rollback. The base URL may end in `/v1` or not. On a development or CI machine the smoke users'
 * values come from `.env.smoke` (`pnpm smoke:prepare`); on a server, from its secrets file in the environment. The
 * whole run must finish within 60 seconds, or it fails (B13 continued 2): a slow gate is a failing gate.
 */
const LIMIT_MS = 60_000;
const argument = process.argv.slice(2).find((arg) => arg.startsWith('--base-url='));
const baseUrl = argument?.slice('--base-url='.length);
if (baseUrl === undefined || !/^https?:\/\/[^/]+/.test(baseUrl)) {
  process.stderr.write('test:smoke: pass --base-url=<the environment, for example https://api.staging.hakoremfarms.com>\n');
  process.exit(2);
}
const smokeFile = resolve(__dirname, '..', '.env.smoke');
if (existsSync(smokeFile)) process.loadEnvFile(smokeFile);
process.env['SMOKE_BASE_URL'] = baseUrl.replace(/\/$/, '').replace(/\/v1$/, '');
const missing = SMOKE_REQUIRED.filter((name) => (process.env[name] ?? '') === '');
if (missing.length > 0) {
  process.stderr.write(`test:smoke: refused, the smoke users are not configured: ${missing.join(', ')} (docs/DEPLOYMENT.md section 5.2; locally, pnpm smoke:prepare)\n`);
  process.exit(2);
}
const started = Date.now();
const result = spawnSync('corepack', ['pnpm', 'exec', 'vitest', 'run', '--project', 'smoke'], { stdio: 'inherit', env: process.env, timeout: LIMIT_MS + 5_000 });
const elapsed = Date.now() - started;
process.stdout.write(`test:smoke: ${(elapsed / 1000).toFixed(1)} s against ${process.env['SMOKE_BASE_URL']}\n`);
if (result.status === 0 && elapsed > LIMIT_MS) {
  process.stderr.write(`test:smoke: failed, the run took ${(elapsed / 1000).toFixed(1)} s, over the 60 s the gate allows\n`);
  process.exit(1);
}
process.exit(result.status ?? 1);
