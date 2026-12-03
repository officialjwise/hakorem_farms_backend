import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { base32Decode, stepAt, totpAt, TOTP_PERIOD_SECONDS } from '../../src/modules/iam/domain/totp';

/**
 * `pnpm load:run -- counter-sale [--duration=60s] [--clerks=50] [--pace=10] [--out-dir=<folder>]`: one k6 scenario from `test/load/` against the
 * local stack (docs/TEST_STRATEGY.md section 13.1, B13 continued 2, ADR-0117). k6 runs as the image pinned below by
 * digest, never an unpinned tag, with the host's network so it reaches the API on 127.0.0.1. Only a local base URL is
 * accepted: a run against staging is B13 deploy's, from its own runner. Every credential comes from `.env` (the seeded
 * staff password) and `.env.smoke` (the smoke supervisor), passed to the container by name, never on the command line;
 * the supervisor's one code is made here, for the step after this one, because k6 cannot keep a TOTP secret safely.
 * Run `pnpm load:prepare` first; leave 30 seconds between two runs (one code per step, A-456).
 */
export const K6_IMAGE = 'grafana/k6@sha256:3ddc8b1a33a2c3d8edc6e99b6a762ae36cba08788463458f5e6a7703e14eb77d'; // 1.3.0
const SCENARIOS = ['reads', 'counter-sale', 'mixed', 'report-during-sales'] as const;

const args = process.argv.slice(2);
const option = (name: string): string | undefined => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const scenario = args.find((arg) => !arg.startsWith('--'));
if (scenario === undefined || !(SCENARIOS as readonly string[]).includes(scenario)) {
  process.stderr.write(`load:run: name a scenario: ${SCENARIOS.join(', ')}\n`);
  process.exit(2);
}
const baseUrl = (option('base-url') ?? 'http://127.0.0.1:3000').replace(/\/$/, '').replace(/\/v1$/, '');
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(baseUrl)) {
  process.stderr.write('load:run: refused, only the local stack (http://127.0.0.1:<port>); a staging run is B13 deploy\'s\n');
  process.exit(2);
}
const root = resolve(__dirname, '..', '..');
for (const file of ['.env', '.env.smoke']) {
  if (!existsSync(join(root, file))) {
    process.stderr.write(`load:run: ${file} is missing (pnpm run setup writes both)\n`);
    process.exit(2);
  }
  process.loadEnvFile(join(root, file));
}
const need = (name: string): string => {
  const value = process.env[name];
  if (value === undefined || value === '') {
    process.stderr.write(`load:run: ${name} is not set\n`);
    process.exit(2);
  }
  return value;
};
const secret = base32Decode(need('SMOKE_SUPERVISOR_TOTP_SECRET'));
const outDir = option('out-dir') ?? join(tmpdir(), 'hakorem-load');
mkdirSync(outDir, { recursive: true });
chmodSync(outDir, 0o777); // the k6 image runs as its own user

const env: Record<string, string> = {
  BASE_URL: baseUrl,
  ORIGIN: need('SMOKE_ORIGIN'),
  LOAD_PASSWORD: need('SEED_STAFF_PASSWORD'),
  LOAD_CLERKS: option('clerks') ?? '50',
  DURATION: option('duration') ?? '60s',
  STOREFRONT_SESSIONS: option('storefront') ?? '500',
  PACE_SECONDS: option('pace') ?? '10',
  SUPERVISOR_EMAIL: need('SMOKE_SUPERVISOR_EMAIL'),
  SUPERVISOR_PASSWORD: need('SMOKE_SUPERVISOR_PASSWORD'),
  SUPERVISOR_TOTP: totpAt(secret, (stepAt(Math.floor(Date.now() / 1000)) + 1) * TOTP_PERIOD_SECONDS),
};
const summary = `/out/${scenario}-summary.json`;
const docker = [
  'run', '--rm', '--network', 'host',
  '-v', `${join(root, 'test', 'load')}:/scripts:ro`,
  '-v', `${outDir}:/out`,
  ...Object.keys(env).flatMap((name) => ['-e', name]),
  K6_IMAGE, 'run', '--quiet', `--summary-export=${summary}`, `/scripts/${scenario}.k6.js`,
];
const result = spawnSync('docker', docker, { stdio: 'inherit', env: { ...process.env, ...env } });
process.stdout.write(`load:run: ${scenario} summary in ${join(outDir, `${scenario}-summary.json`)}\n`);
process.exit(result.status ?? 1);
