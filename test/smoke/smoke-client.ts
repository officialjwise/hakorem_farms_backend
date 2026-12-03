import { randomUUID } from 'node:crypto';
import { base32Decode, stepAt, totpAt, TOTP_PERIOD_SECONDS } from '../../src/modules/iam/domain/totp';

/**
 * What the smoke suite needs from its environment (docs/TEST_STRATEGY.md section 3.5, A-456). `pnpm test:smoke` refuses
 * to start without every value: the base URL, the console origin the API allows, and the two smoke users at the test
 * branch (a cashier, and a supervisor with an authenticator, because the maker is never the checker). Locally and in
 * CI `pnpm smoke:prepare` writes them to `.env.smoke`; on a server they come from its secrets file.
 */
export const SMOKE_REQUIRED = [
  'SMOKE_BASE_URL',
  'SMOKE_ORIGIN',
  'SMOKE_CASHIER_EMAIL',
  'SMOKE_CASHIER_PASSWORD',
  'SMOKE_SUPERVISOR_EMAIL',
  'SMOKE_SUPERVISOR_PASSWORD',
  'SMOKE_SUPERVISOR_TOTP_SECRET',
] as const;

export function smokeEnv(name: (typeof SMOKE_REQUIRED)[number]): string {
  const value = process.env[name];
  if (value === undefined || value === '') throw new Error(`${name} is not set: run through pnpm test:smoke, which names what is missing`);
  return value;
}

/** Optional settings, with the seeded farm's values (docs/OPERATIONS.md section 3.1). */
export const SMOKE_BRANCH_CODE = process.env['SMOKE_BRANCH_CODE'] ?? 'TST';
export const SMOKE_TILL_CODE = process.env['SMOKE_TILL_CODE'] ?? 'SMK1';
export const SMOKE_PRODUCT_SKU = process.env['SMOKE_PRODUCT_SKU'] ?? 'PRD-0002';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a smoke answer is read field by field, as a screen does
export type Json = any;

export interface Answer {
  readonly status: number;
  readonly body: Json;
}

/** One signed-in person: the session's cookies and CSRF token, as a browser holds them. */
export class SmokeSession {
  private readonly cookies = new Map<string, string>();
  csrfToken = '';
  principalId = '';

  constructor(readonly label: string) {}

  store(setCookie: string[]): void {
    for (const header of setCookie) {
      const pair = header.split(';')[0]!;
      const at = pair.indexOf('=');
      const value = pair.slice(at + 1).trim();
      if (value === '' || /Max-Age=0/i.test(header)) this.cookies.delete(pair.slice(0, at).trim());
      else this.cookies.set(pair.slice(0, at).trim(), value);
    }
  }

  cookieHeader(): string {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
  }
}

export async function call(
  method: 'GET' | 'POST',
  path: string,
  options: { readonly session?: SmokeSession; readonly body?: unknown; readonly headers?: Record<string, string>; readonly idempotencyKey?: string } = {},
): Promise<Answer> {
  const headers: Record<string, string> = { Origin: smokeEnv('SMOKE_ORIGIN'), ...(options.headers ?? {}) };
  if (options.session !== undefined) headers['Cookie'] = options.session.cookieHeader();
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
    headers['Idempotency-Key'] = options.idempotencyKey ?? randomUUID();
    if (options.session !== undefined) headers['X-CSRF-Token'] = options.session.csrfToken;
  }
  const response = await fetch(`${smokeEnv('SMOKE_BASE_URL')}/v1${path}`, {
    method,
    headers,
    ...(method === 'POST' ? { body: JSON.stringify(options.body ?? {}) } : {}),
    signal: AbortSignal.timeout(10_000),
  });
  options.session?.store(response.headers.getSetCookie());
  const text = await response.text();
  return { status: response.status, body: text === '' ? null : (JSON.parse(text) as Json) };
}

/** Fails with the answer itself, so a failed smoke run says what the server said. */
export function expectStatus(answer: Answer, status: number, what: string): Json {
  if (answer.status !== status) throw new Error(`${what}: expected ${status}, got ${answer.status} ${JSON.stringify(answer.body)}`);
  return answer.body;
}

/**
 * The supervisor's authenticator. The server takes three steps at any instant (the current one and one either side)
 * and refuses a step at or before the last it took, so the run's one code is the latest step it will take: the code
 * signs the supervisor in, and a sign-in with a code counts as the step-up for five minutes, which covers the run.
 * Two runs against one environment therefore need 30 seconds between them (A-456).
 */
export class Authenticator {
  private readonly secret: Buffer;

  constructor(secretBase32: string) {
    this.secret = base32Decode(secretBase32);
  }

  code(): string {
    return totpAt(this.secret, (stepAt(Math.floor(Date.now() / 1000)) + 1) * TOTP_PERIOD_SECONDS);
  }
}

export async function signIn(session: SmokeSession, email: string, password: string, authenticator?: Authenticator): Promise<void> {
  const first = await call('POST', '/auth/staff/login', { session, body: { identifier: email, password, deviceLabel: `Smoke suite (${session.label})` } });
  let body = expectStatus(first, 200, `${session.label} signs in`);
  if (body.status === 'TOTP_REQUIRED') {
    if (authenticator === undefined) throw new Error(`${session.label} was asked for a code and has no authenticator`);
    body = expectStatus(await call('POST', '/auth/totp/verify', { session, body: { challengeToken: body.challengeToken, code: authenticator.code() } }), 200, `${session.label} enters a code`);
  }
  if (body.status !== 'AUTHENTICATED') throw new Error(`${session.label} is not signed in: ${String(body.status)}`);
  session.csrfToken = body.session.csrfToken as string;
  session.principalId = body.session.principal.id as string;
}

/** Waits for a condition the worker brings about (a rendering), polling; fails after `seconds`. */
export async function eventually<T>(what: string, seconds: number, probe: () => Promise<T | undefined>): Promise<T> {
  const until = Date.now() + seconds * 1000;
  for (;;) {
    const found = await probe();
    if (found !== undefined) return found;
    if (Date.now() > until) throw new Error(`${what}: not within ${seconds} s`);
    await new Promise((done) => setTimeout(done, 500));
  }
}
