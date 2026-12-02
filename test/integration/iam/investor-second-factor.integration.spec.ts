import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { base32Decode, totpAt } from '../../../src/modules/iam/domain/totp';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { consoleGet, CookieJar, createUser, enrolAndLogin, relaxRateLimits, setPortalPassword, testStartTime, type TestUser } from '../../support/iam';
import { startTestApp, TEST_ORIGIN, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * A-385 closed (the owner's decision 4 of 2026-12-02, ADR-0115): every investor enrols an authenticator app at first
 * login and needs its code to sign in, through IAM's existing TOTP machinery. An investor without a factor reaches no
 * portal read; a session that never passed a second factor is refused; a wrong code is refused and counted exactly as a
 * staff login's.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
const investors: TestUser[] = [];

const admin = () => database.pool('admin');
const post = (path: string, body: object) => request(api.server).post(path).set('Origin', TEST_ORIGIN).send(body);
const PORTAL_READS = ['/v1/investor/me', '/v1/investor/capital-transactions', '/v1/investor/distributions', '/v1/investor/statement', '/v1/investor/documents'];
const now = () => Math.floor(clock.now().getTime() / 1000);

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }, { tradingDay: true, investors: true, reporting: true }));
  const { rows } = await admin().query<{ principal_id: string }>('SELECT principal_id FROM cap.investor WHERE principal_id IS NOT NULL ORDER BY legal_name');
  expect(rows.length).toBeGreaterThanOrEqual(2);
  for (const row of rows.slice(0, 2)) investors.push(await setPortalPassword(database, row.principal_id));
});

afterAll(async () => {
  await api.close();
  await database.drop();
});

describe('an investor without a second factor reaches nothing', () => {
  it('answers a correct password with TOTP_ENROLMENT_REQUIRED, sets no session cookie, and no portal read opens', async () => {
    const investor = investors[0]!;
    const first = await post('/v1/auth/investor/login', { identifier: investor.identifier, password: investor.password });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ status: 'TOTP_ENROLMENT_REQUIRED', challengeToken: expect.stringMatching(/^hk1\.ch\./), session: null });
    expect(first.headers['set-cookie']).toBeUndefined();
    for (const path of PORTAL_READS) {
      expect((await request(api.server).get(path).set('Origin', TEST_ORIGIN)).status, path).toBe(401);
      expect((await request(api.server).get(path).set('Origin', TEST_ORIGIN).set('Authorization', `Bearer ${first.body.challengeToken as string}`)).status, path).toBe(401);
    }
    expect((await admin().query("SELECT count(*)::int AS n FROM iam.session WHERE principal_id = $1", [investor.principalId])).rows[0].n).toBe(0);
  });

  it('refuses a live investor session that never passed a second factor, as one issued before the owner\'s decision was', async () => {
    const investor = investors[1]!;
    const signedIn = await enrolAndLogin(api.server, investor, () => clock.now());
    expect((await consoleGet(api.server, signedIn, '/v1/investor/me')).status).toBe(200);
    // A session opened by password alone, as every investor's was before 2026-12-02: no second factor on it.
    await admin().query('UPDATE iam.session SET stepped_up_at = NULL WHERE id = $1', [signedIn.sessionId]);
    for (const path of PORTAL_READS) {
      expect((await consoleGet(api.server, signedIn, path)).status, path).toBe(401);
    }
  });
});

describe('an investor with a second factor signs in with its code', () => {
  let secret: Buffer;

  it('enrols an authenticator at first login, which completes the login, and reads the portal', async () => {
    const investor = investors[0]!;
    const first = await post('/v1/auth/investor/login', { identifier: investor.identifier, password: investor.password });
    const challengeToken = first.body.challengeToken as string;
    const started = await post('/v1/auth/totp/enrol', { challengeToken });
    expect(started.status, JSON.stringify(started.body)).toBe(200);
    secret = base32Decode(started.body.secretBase32 as string);
    const confirmed = await post('/v1/auth/totp/confirm', { challengeToken, code: totpAt(secret, now()) });
    expect(confirmed.status, JSON.stringify(confirmed.body)).toBe(200);
    const jar = new CookieJar();
    jar.store(confirmed.headers['set-cookie']);
    expect(jar.get('__Host-hk_i_at')).toBeDefined();
    const me = await request(api.server).get('/v1/investor/me').set('Cookie', jar.header());
    expect(me.status, JSON.stringify(me.body)).toBe(200);
  });

  it('asks for the code at every later login and signs in with it', async () => {
    clock.set(new Date(clock.now().getTime() + 60_000));
    const investor = investors[0]!;
    const first = await post('/v1/auth/investor/login', { identifier: investor.identifier, password: investor.password });
    expect(first.body).toMatchObject({ status: 'TOTP_REQUIRED', session: null });
    const verified = await post('/v1/auth/totp/verify', { challengeToken: first.body.challengeToken, code: totpAt(secret, now()) });
    expect(verified.status, JSON.stringify(verified.body)).toBe(200);
    expect(verified.body.status).toBe('AUTHENTICATED');
    const jar = new CookieJar();
    jar.store(verified.headers['set-cookie']);
    expect((await request(api.server).get('/v1/investor/distributions').set('Cookie', jar.header())).status).toBe(200);
  });

  it('refuses a wrong code and counts it exactly as a staff login\'s: audited LOGIN_FAILED, the challenge spent after the same number of tries', async () => {
    clock.set(new Date(clock.now().getTime() + 60_000));
    const branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
    const staff = await createUser(database, { name: 'Nana Ofori', grants: [{ role: 'ACCOUNTANT', branchId }] });
    const staffSecret = (await enrolAndLogin(api.server, staff, () => clock.now())).secret;
    expect(staffSecret.length).toBeGreaterThan(0);
    const triesUntilSpent = async (user: TestUser, path: string): Promise<{ statuses: string[]; audited: number }> => {
      const first = await post(path, { identifier: user.identifier, password: user.password });
      expect(first.body.status).toBe('TOTP_REQUIRED');
      const statuses: string[] = [];
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const wrong = await post('/v1/auth/totp/verify', { challengeToken: first.body.challengeToken, code: '000000' });
        statuses.push(`${wrong.status} ${wrong.body.error.code as string}`);
      }
      const audited = await admin().query<{ n: number }>(
        "SELECT count(*)::int AS n FROM platform.audit_event WHERE action = 'LOGIN_FAILED' AND actor_id = $1 AND metadata->>'reason' = 'TOTP_INVALID'",
        [user.principalId],
      );
      return { statuses, audited: audited.rows[0]!.n };
    };
    const investorTries = await triesUntilSpent(investors[0]!, '/v1/auth/investor/login');
    const staffTries = await triesUntilSpent(staff, '/v1/auth/staff/login');
    expect(investorTries.statuses[0]).toBe('401 TOTP_INVALID');
    expect(investorTries.statuses.at(-1)).toBe('401 CHALLENGE_EXPIRED');
    expect(investorTries).toEqual(staffTries);
    const realms = await admin().query<{ realm: string }>("SELECT DISTINCT metadata->>'realm' AS realm FROM platform.audit_event WHERE action = 'LOGIN_FAILED' AND actor_id = $1", [investors[0]!.principalId]);
    expect(realms.rows).toEqual([{ realm: 'INVESTOR' }]);
  });
});
