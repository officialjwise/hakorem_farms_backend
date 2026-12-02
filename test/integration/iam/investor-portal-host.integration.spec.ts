import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ManualClock } from '@hakorem/kernel';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { base32Decode, totpAt } from '../../../src/modules/iam/domain/totp';
import { CookieJar, createBranch, createUser, relaxRateLimits, testStartTime, type TestUser } from '../../support/iam';
import { startTestApp, TEST_ORIGIN, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The investor portal on its own subdomain (the owner, 2026-11-23 and 2026-12-02, ADR-0115): the portal's host takes
 * only investor sessions and the console's API host none, so neither session's cookie is accepted by the other; each
 * cookie is `__Host-` with no Domain, so a browser sends it only to the host that set it; and the repository's Caddyfile
 * serves the portal with the API proxied at its own /v1, never rewriting a cookie.
 */
const PORTAL = 'investors.hakoremfarms.test';
const API = 'api.hakoremfarms.test';
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let staffUser: TestUser;
let investorUser: TestUser;
let staffJar: CookieJar;
let investorJar: CookieJar;
let investorSetCookie: string[];

const post = (host: string, path: string, body: object) => request(api.server).post(path).set('Host', host).set('Origin', TEST_ORIGIN).send(body);
const session = (host: string, jar: CookieJar, path = '/v1/auth/session') => request(api.server).get(path).set('Host', host).set('Cookie', jar.header());

/** Signs in through the second factor on a host, as a browser on it would; returns the cookies it was given. */
async function signIn(host: string, user: TestUser, loginPath: string): Promise<{ jar: CookieJar; setCookie: string[] }> {
  const first = await post(host, loginPath, { identifier: user.identifier, password: user.password });
  expect(first.body.status, JSON.stringify(first.body)).toBe('TOTP_ENROLMENT_REQUIRED');
  const challengeToken = first.body.challengeToken as string;
  const started = await post(host, '/v1/auth/totp/enrol', { challengeToken });
  const secret = base32Decode(started.body.secretBase32 as string);
  const confirmed = await post(host, '/v1/auth/totp/confirm', { challengeToken, code: totpAt(secret, Math.floor(clock.now().getTime() / 1000)) });
  expect(confirmed.status, JSON.stringify(confirmed.body)).toBe(200);
  const jar = new CookieJar();
  const setCookie = confirmed.headers['set-cookie'] as unknown as string[];
  jar.store(setCookie);
  return { jar, setCookie };
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { INVESTOR_PORTAL_HOST: PORTAL } });
  const branch = await createBranch(database);
  staffUser = await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId: branch.branchId }] });
  investorUser = await createUser(database, { name: 'Kofi Ampofo', realm: 'INVESTOR' });
  ({ jar: staffJar } = await signIn(API, staffUser, '/v1/auth/staff/login'));
  ({ jar: investorJar, setCookie: investorSetCookie } = await signIn(PORTAL, investorUser, '/v1/auth/investor/login'));
});

afterAll(async () => {
  await api.close();
  await database.drop();
});

describe('each surface accepts only its own sessions', () => {
  it('accepts the investor\'s session on the portal\'s host and the staff session on the console\'s API host', async () => {
    expect((await session(PORTAL, investorJar)).body).toMatchObject({ realm: 'INVESTOR' });
    expect((await session(API, staffJar)).body).toMatchObject({ realm: 'STAFF' });
  });

  it('refuses the investor\'s cookie on the console\'s API host, even asked for by name', async () => {
    expect((await session(API, investorJar)).status).toBe(401);
    expect((await session(API, investorJar, '/v1/investor/me')).status).toBe(401);
    expect((await session(API, investorJar, '/v1/auth/session?realm=INVESTOR')).status).toBe(401);
  });

  it('refuses the staff cookie on the portal\'s host, at a staff operation and at the own-account reads', async () => {
    expect((await session(PORTAL, staffJar)).status).toBe(401);
    expect((await session(PORTAL, staffJar, '/v1/products')).status).toBe(401);
    expect((await session(PORTAL, staffJar, '/v1/auth/session?realm=STAFF')).status).toBe(401);
  });

  it('refreshes each session only on its own host', async () => {
    const refresh = (host: string, jar: CookieJar) => request(api.server).post('/v1/auth/refresh').set('Host', host).set('Origin', TEST_ORIGIN).set('Cookie', jar.header()).send({});
    expect((await refresh(API, investorJar)).status).toBe(401);
    expect((await refresh(PORTAL, staffJar)).status).toBe(401);
    // A browser holding both (it never would) still gets only its host's realm.
    const both = new CookieJar();
    both.store([...((staffJar.header().split('; ')))].map((c) => `${c}; Path=/`));
    both.store([...((investorJar.header().split('; ')))].map((c) => `${c}; Path=/`));
    const onPortal = await refresh(PORTAL, both);
    expect(onPortal.status, JSON.stringify(onPortal.body)).toBe(200);
    expect(onPortal.body.realm).toBe('INVESTOR');
  });

  it('refuses each login on the other surface\'s host before checking any password', async () => {
    const onApi = await post(API, '/v1/auth/investor/login', { identifier: investorUser.identifier, password: investorUser.password });
    const onPortal = await post(PORTAL, '/v1/auth/staff/login', { identifier: staffUser.identifier, password: staffUser.password });
    const customerOnPortal = await post(PORTAL, '/v1/auth/customer/login', { identifier: 'nobody@hakoremfarms.test', password: 'not-a-real-one' });
    for (const refused of [onApi, onPortal, customerOnPortal]) {
      expect(refused.status).toBe(401);
      expect(refused.body.error.code).toBe('UNAUTHENTICATED');
      expect(refused.headers['set-cookie']).toBeUndefined();
    }
  });
});

describe('neither cookie is sent to the other surface', () => {
  it('sets the investor\'s cookies host-only: __Host- prefixed, Secure, Path=/, HttpOnly, SameSite=Strict and no Domain', () => {
    const names = investorSetCookie.map((c) => c.split('=')[0]);
    expect(names.sort()).toEqual(['__Host-hk_i_at', '__Host-hk_i_rt']);
    for (const cookie of investorSetCookie) {
      expect(cookie).toMatch(/; Secure/i);
      expect(cookie).toMatch(/; Path=\//i);
      expect(cookie).toMatch(/; HttpOnly/i);
      expect(cookie).toMatch(/; SameSite=Strict/i);
      // With no Domain a browser keeps the cookie for the portal's host alone and never sends it to the API's host.
      expect(cookie).not.toMatch(/; Domain=/i);
    }
  });

  it('serves the portal on its own host in the Caddyfile, the API proxied at its own /v1, and no cookie rewritten', () => {
    // The directives only: its comments explain what it never does.
    const caddyfile = readFileSync(resolve(__dirname, '../../../infra/caddy/Caddyfile'), 'utf8').split('\n').filter((line) => !line.trimStart().startsWith('#')).join('\n');
    const block = (host: string) => {
      const start = caddyfile.indexOf(`\n${host} {`);
      expect(start, host).toBeGreaterThan(0);
      return caddyfile.slice(start, caddyfile.indexOf('\n}\n', start));
    };
    const portal = block('{$DOMAIN_INVESTORS}');
    const apiRoute = portal.slice(portal.indexOf('handle /v1/* {'), portal.indexOf('\thandle {'));
    expect(apiRoute).toContain('import /etc/caddy/upstream.caddy');
    expect(portal).toContain("connect-src 'self'");
    expect(block('{$DOMAIN_API}')).not.toContain('/srv/investors');
    expect(caddyfile).not.toMatch(/Set-Cookie|cookie_domain|header_down/i);
  });
});
