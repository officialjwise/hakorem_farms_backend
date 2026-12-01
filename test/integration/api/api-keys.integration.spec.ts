import { createHash, randomUUID } from 'node:crypto';
import { ManualClock, toBusinessDate } from '@hakorem/kernel';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ExceptionSweep } from '../../../src/modules/rpt';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { stepUp } from '../../support/fin';
import { consoleGet, consolePatch, consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type RoleCode, type TestSession } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * Integrations and their API keys (B12 continued 13, FR-API-007, ADR-0112, A-432 to A-435): who manages them; a scope
 * never wider than its maker holds and never administration, investor, counter or second-factor permissions; a key
 * shown once and kept only as its SHA-256, never in a log line, an audit row or a stored answer; a key used within its
 * scope and refused outside it (FR-API-007's "a key scoped to inv.stock.read calling POST /orders gets 403"), refused on
 * an operation that takes no key, limited per key, revoked at once, rotated with a grace, stopped by a suspension; and
 * abuse cases 77 to 79 each blocked and on the daily exception report.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let owner: TestSession & { readonly secret: Buffer };
let manager: TestSession & { readonly secret: Buffer };
let branchId: string;
let otherBranchId: string;
let stockRoleId: string;
let wideRoleId: string;
let notHeldRoleId: string;
let notHeldPermission: string;
const wrong = new Map<string, TestSession>();
const secrets: string[] = [];
const admin = () => database.pool('admin');
const post = (session: TestSession, path: string, body: object, key = randomUUID()) => consolePost(api.server, session, `/v1${path}`, key).send(body);
const withKey = (key: string, method: 'get' | 'post', path: string) => {
  const call = request(api.server)[method](`/v1${path}`).set('Authorization', `Bearer ${key}`);
  return method === 'post' ? call.set('Idempotency-Key', randomUUID()) : call;
};
const sweep = () => runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(ExceptionSweep).run());
const items = async (sourceKind: string) =>
  (await admin().query('SELECT kind, source_kind, severity, abuse_cases FROM rpt.exception_item WHERE source_kind = $1 ORDER BY raised_at', [sourceKind])).rows;
const daily = async () => (await consoleGet(api.server, owner, `/v1/exceptions/daily-report?date=${toBusinessDate(clock.now())}`)).body.items as { kind: string; sourceKind: string | null; abuseCases: number[] }[];

async function makeRole(code: string, permissions: readonly string[]): Promise<string> {
  const id = randomUUID();
  await admin().query("INSERT INTO iam.role (id, code, name, created_by, updated_by) VALUES ($1, $2, $2, $3, $3)", [id, code, SYSTEM_PRINCIPAL]);
  for (const permission of permissions) {
    await admin().query('INSERT INTO iam.role_permission (role_id, permission_code, created_by, updated_by) VALUES ($1, $2, $3, $3)', [id, permission, SYSTEM_PRINCIPAL]);
  }
  return id;
}

async function integration(session: TestSession, name: string, roleIds: readonly string[], branchIds: readonly string[] = [branchId]) {
  return post(session, '/integrations', { name, ownerContact: 'Integrator on-call, it@integrator.example', purpose: 'Reads stock for a partner', roleIds, branchIds });
}

async function issue(session: TestSession, integrationId: string, rateLimitPerMinute = 60): Promise<string> {
  const issued = await post(session, '/iam/api-credentials', { integrationId, rateLimitPerMinute });
  expect(issued.status, JSON.stringify(issued.body)).toBe(201);
  secrets.push(issued.body.secret as string);
  return issued.body.secret as string;
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '864000' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  otherBranchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code <> 'DDW' AND status = 'ACTIVE' ORDER BY code LIMIT 1")).rows[0]!.id;
  owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }, { role: 'OWNER', branchId: otherBranchId }] }), () => clock.now());
  manager = await enrolAndLogin(api.server, await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] }), () => clock.now());
  wrong.set('ACCOUNTANT', await enrolAndLogin(api.server, await createUser(database, { name: 'Wrong accountant', grants: [{ role: 'ACCOUNTANT', branchId }] }), () => clock.now()));
  for (const role of ['STOREKEEPER', 'CASHIER', 'SALES', 'DRIVER', 'FARM_HAND'] as const satisfies readonly RoleCode[]) {
    wrong.set(role, await login(api.server, await createUser(database, { name: `Wrong ${role.toLowerCase()}`, grants: [{ role, branchId }] })));
  }
  stockRoleId = await makeRole('INTEGRATION_STOCK', ['inv.stock.read']);
  const firstOf = async (module: string) => (await admin().query<{ code: string }>('SELECT code FROM iam.permission WHERE module = $1 ORDER BY code LIMIT 1', [module])).rows[0]!.code;
  wideRoleId = await makeRole('INTEGRATION_TOO_WIDE', ['inv.stock.read', await firstOf('aud'), await firstOf('iam')]);
  // A permission the Manager does not hold, needing no step-up and outside the modules no key may reach.
  notHeldPermission = (
    await admin().query<{ code: string }>(
      `SELECT p.code FROM iam.permission p WHERE NOT p.requires_step_up AND p.module NOT IN ('iam', 'aud', 'api', 'cap', 'pos')
          AND p.code NOT IN (SELECT rp.permission_code FROM iam.role_permission rp JOIN iam.role r ON r.id = rp.role_id WHERE r.code = 'MANAGER' AND rp.deleted_at IS NULL)
        ORDER BY p.code LIMIT 1`,
    )
  ).rows[0]!.code;
  notHeldRoleId = await makeRole('INTEGRATION_NOT_HELD', [notHeldPermission]);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('who manages integrations and their keys', () => {
  it('refuses every role but the Owner and the Manager, on every operation, and writes nothing', async () => {
    for (const [role, session] of wrong) {
      expect((await consoleGet(api.server, session, '/v1/integrations')).status, role).toBe(403);
      expect((await consoleGet(api.server, session, '/v1/iam/api-credentials')).status, role).toBe(403);
      expect((await integration(session, `By ${role}`, [stockRoleId])).status, role).toBe(403);
      expect((await post(session, '/iam/api-credentials', { integrationId: randomUUID(), rateLimitPerMinute: 60 })).status, role).toBe(403);
      expect((await post(session, `/iam/api-credentials/${randomUUID()}/revoke`, { reason: 'x' })).status, role).toBe(403);
      expect((await post(session, `/integrations/${randomUUID()}/suspend`, { reason: 'x' })).status, role).toBe(403);
    }
    expect((await admin().query("SELECT count(*)::int AS n FROM api.integration WHERE name LIKE 'By %'")).rows[0].n).toBe(0);
  });

  it('asks a fresh step-up to register an integration or issue a key', async () => {
    clock.advanceBy(10 * 60_000);
    const stale = await integration(manager, 'Stale step-up', [stockRoleId]);
    expect(stale.status).toBe(403);
    expect(stale.body.error.code).toBe('STEP_UP_REQUIRED');
    await stepUp(api.server, manager, clock);
    await stepUp(api.server, owner, clock);
  });
});

describe('a scope is never too wide (abuse case 78)', () => {
  it('refuses administration permissions, a TOTP role and a permission the maker does not hold, naming each, and reports the attempt', async () => {
    const wide = await integration(manager, 'Too wide', [wideRoleId]);
    expect(wide.status).toBe(422);
    expect(wide.body.error.code).toBe('INTEGRATION_SCOPE_TOO_WIDE');
    expect((wide.body.error.details as { code: string }[]).map((d) => d.code).sort()).toEqual(['ADMINISTRATION', 'ADMINISTRATION']);
    const ownerRole = (await admin().query<{ id: string }>("SELECT id FROM iam.role WHERE code = 'OWNER'")).rows[0]!.id;
    const totp = await integration(manager, 'Owner role', [ownerRole]);
    expect(totp.status).toBe(422);
    expect((totp.body.error.details as { code: string }[]).map((d) => d.code)).toContain('TOTP_ROLE');
    const notHeld = await integration(manager, 'Not held', [notHeldRoleId]);
    expect(notHeld.status).toBe(422);
    expect(notHeld.body.error.details).toEqual([expect.objectContaining({ code: 'NOT_HELD_BY_MAKER', field: `/roleIds/INTEGRATION_NOT_HELD/${notHeldPermission}` })]);
    // A branch the Manager does not manage integrations at is refused before anything else.
    expect((await integration(manager, 'Other branch', [stockRoleId], [otherBranchId])).status).toBe(403);
    expect((await admin().query('SELECT count(*)::int AS n FROM api.integration')).rows[0].n).toBe(0);
    expect((await admin().query("SELECT count(*)::int AS n FROM iam.principal WHERE kind = 'API_KEY' AND display_name IN ('Too wide', 'Owner role', 'Not held')")).rows[0].n).toBe(0);
    await sweep();
    expect(await items('API_SCOPE_REFUSED')).toEqual(Array.from({ length: 3 }, () => ({ kind: 'PERMISSION_CHANGE', source_kind: 'API_SCOPE_REFUSED', severity: 'URGENT', abuse_cases: [78] })));
  });
});

describe('a reader sees only integrations whose every branch they hold the permission at', () => {
  it('hides an integration across two branches from the Manager of one, alike with one that does not exist', async () => {
    const both = await integration(owner, 'Two branches', [stockRoleId], [branchId, otherBranchId]);
    expect(both.status, JSON.stringify(both.body)).toBe(201);
    expect((await consoleGet(api.server, manager, `/v1/integrations/${both.body.id as string}`)).status).toBe(404);
    expect((await consoleGet(api.server, manager, `/v1/integrations/${randomUUID()}`)).status).toBe(404);
    expect(((await consoleGet(api.server, manager, '/v1/integrations')).body.data as { id: string }[]).map((i) => i.id)).not.toContain(both.body.id);
    expect(((await consoleGet(api.server, owner, '/v1/integrations')).body.data as { id: string }[]).map((i) => i.id)).toContain(both.body.id);
    const changed = await consolePatch(api.server, owner, `/v1/integrations/${both.body.id as string}`).send({ version: 1, purpose: 'Reads stock at one shop', branchIds: [branchId] });
    expect(changed.status, JSON.stringify(changed.body)).toBe(200);
    expect(changed.body).toMatchObject({ branchIds: [branchId], purpose: 'Reads stock at one shop' });
    expect((await consoleGet(api.server, manager, `/v1/integrations/${both.body.id as string}`)).status).toBe(200);
  });
});

describe('a key is shown once and kept only as its hash (FR-API-007)', () => {
  let integrationId: string;
  let key: string;

  it('registers an integration with its scope, and issues a key answered once', async () => {
    const created = await integration(manager, 'Partner stock feed', [stockRoleId]);
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body).toMatchObject({ name: 'Partner stock feed', status: 'ACTIVE', roles: ['INTEGRATION_STOCK'], branchIds: [branchId], credentialCount: 0, webhookEndpointCount: 0, version: 1 });
    integrationId = created.body.id as string;
    const idempotencyKey = randomUUID();
    const issued = await post(manager, '/iam/api-credentials', { integrationId, rateLimitPerMinute: 60 }, idempotencyKey);
    expect(issued.status).toBe(201);
    key = issued.body.secret as string;
    secrets.push(key);
    expect(key).toMatch(/^hk_live_[A-Za-z0-9]{8}\.[A-Za-z0-9_-]{43}$/);
    expect(issued.body.credential).toMatchObject({ integrationId, integrationName: 'Partner stock feed', keyPrefix: key.split('.')[0], rateLimitPerMinute: 60, revokedAt: null, lastUsedAt: null });
    const stored = (await admin().query('SELECT key_hash FROM iam.api_credential WHERE id = $1', [issued.body.credential.id])).rows[0];
    expect(Buffer.compare(stored.key_hash as Buffer, createHash('sha256').update(key).digest())).toBe(0);
    const replay = await post(manager, '/iam/api-credentials', { integrationId, rateLimitPerMinute: 60 }, idempotencyKey);
    expect(replay.status).toBe(422);
    expect(replay.body.error.code).toBe('API_KEY_SHOWN_ONCE');
    const listed = await consoleGet(api.server, manager, `/v1/iam/api-credentials?integrationId=${integrationId}`);
    expect(listed.body.data).toHaveLength(1);
    expect(JSON.stringify(listed.body)).not.toContain(key.split('.')[1]);
    expect((await consoleGet(api.server, manager, `/v1/integrations/${integrationId}`)).body.credentialCount).toBe(1);
  });

  it('lets the key read within its scope and refuses it outside, as any caller (FR-API-007)', async () => {
    const read = await withKey(key, 'get', `/stock/on-hand?branchId=${branchId}`);
    expect(read.status, JSON.stringify(read.body)).toBe(200);
    const order = await withKey(key, 'post', '/orders').send({ channel: 'WHOLESALE', customerId: randomUUID(), fulfilmentMode: 'COLLECTION', paymentTerms: 'CREDIT', lines: [{ productId: randomUUID(), quantity: '1.000' }] });
    expect(order.status).toBe(403);
    expect((await withKey(key, 'get', '/products')).status).toBe(403);
    expect((await withKey(key, 'get', `/stock/on-hand?branchId=${otherBranchId}`)).status).toBe(403);
    expect((await withKey(key, 'get', '/integrations')).status).toBe(403);
    expect((await admin().query('SELECT last_used_at FROM iam.api_credential WHERE key_prefix = $1', [key.split('.')[0]])).rows[0].last_used_at).not.toBeNull();
  });

  it('refuses a key on an operation that takes none, and reports it (abuse case 79)', async () => {
    const session = await withKey(key, 'get', '/auth/session');
    expect(session.status).toBe(403);
    await sweep();
    expect(await items('API_KEY_NOT_ACCEPTED')).toEqual([{ kind: 'AUTHORISATION_FAILURE', source_kind: 'API_KEY_NOT_ACCEPTED', severity: 'REVIEW', abuse_cases: [79] }]);
    const refusals = (await admin().query("SELECT abuse_cases FROM rpt.exception_item WHERE kind = 'AUTHORISATION_FAILURE' AND actor_ref = (SELECT principal_id FROM api.integration WHERE id = $1) AND source_kind = 'IAM_REFUSAL'", [integrationId])).rows;
    expect(refusals.length).toBeGreaterThanOrEqual(3);
    expect(refusals.every((r) => (r.abuse_cases as number[]).includes(79))).toBe(true);
  });

  it('limits each key per minute and reports the first call past it once (abuse case 79)', async () => {
    const limited = await issue(manager, integrationId, 3);
    for (let i = 0; i < 3; i += 1) expect((await withKey(limited, 'get', `/stock/on-hand?branchId=${branchId}`)).status).toBe(200);
    const over = await withKey(limited, 'get', `/stock/on-hand?branchId=${branchId}`);
    expect(over.status).toBe(429);
    expect(Number(over.headers['retry-after'])).toBeGreaterThan(0);
    expect((await withKey(limited, 'get', `/stock/on-hand?branchId=${branchId}`)).status).toBe(429);
    // Another key of the same integration has its own window.
    expect((await withKey(key, 'get', `/stock/on-hand?branchId=${branchId}`)).status).toBe(200);
    await sweep();
    expect(await items('API_KEY_RATE_LIMITED')).toEqual([{ kind: 'AUTHORISATION_FAILURE', source_kind: 'API_KEY_RATE_LIMITED', severity: 'REVIEW', abuse_cases: [79] }]);
  });

  it('refuses a wrong secret, an unknown key and a malformed one alike (401), and reports a wrong secret on a real key (abuse case 77)', async () => {
    const [prefix] = key.split('.');
    const guessed = `${prefix!}.${'A'.repeat(43)}`;
    for (const presented of [guessed, `hk_live_ZZZZZZZZ.${'B'.repeat(43)}`, 'not-a-key']) {
      const refused = await withKey(presented, 'get', `/stock/on-hand?branchId=${branchId}`);
      expect(refused.status, presented).toBe(401);
      expect(refused.body.error.code).toBe('UNAUTHENTICATED');
    }
    await sweep();
    expect(await items('API_KEY_REFUSED')).toEqual([{ kind: 'AUTHORISATION_FAILURE', source_kind: 'API_KEY_REFUSED', severity: 'URGENT', abuse_cases: [77] }]);
  });

  it('stops every key of a suspended integration at once, and lets them act again once resumed', async () => {
    const suspended = await post(manager, `/integrations/${integrationId}/suspend`, { reason: 'Unexpected volume from the partner' });
    expect(suspended.status).toBe(200);
    expect(suspended.body.status).toBe('SUSPENDED');
    expect((await withKey(key, 'get', `/stock/on-hand?branchId=${branchId}`)).status).toBe(401);
    expect((await post(manager, '/iam/api-credentials', { integrationId, rateLimitPerMinute: 60 })).status).toBe(422);
    expect((await post(manager, `/integrations/${integrationId}/suspend`, { reason: 'again' })).status).toBe(422);
    expect((await post(manager, `/integrations/${integrationId}/resume`, { reason: 'Partner fixed its polling' })).status).toBe(200);
    expect((await withKey(key, 'get', `/stock/on-hand?branchId=${branchId}`)).status).toBe(200);
  });

  it('reports every key issued and every scope set (abuse case 78)', async () => {
    await sweep();
    const issued = await items('API_KEY_ISSUED');
    expect(issued.length).toBe(2);
    expect(issued.every((i) => i.kind === 'PERMISSION_CHANGE' && i.severity === 'REVIEW' && (i.abuse_cases as number[]).includes(78))).toBe(true);
    expect(await items('API_SCOPE_SET')).toEqual(Array.from({ length: 3 }, () => ({ kind: 'PERMISSION_CHANGE', source_kind: 'API_SCOPE_SET', severity: 'REVIEW', abuse_cases: [78] })));
  });

  it('shows the cases on the Owner’s daily exception report', async () => {
    const report = await daily();
    const cases = new Set(report.flatMap((i) => i.abuseCases));
    for (const n of [77, 78, 79]) expect(cases.has(n), String(n)).toBe(true);
  });

  it('rotates a key: the new one acts at once, the old one until its 24-hour grace ends', async () => {
    const id = (await admin().query<{ id: string }>('SELECT id FROM iam.api_credential WHERE key_prefix = $1', [key.split('.')[0]])).rows[0]!.id;
    const rotated = await post(manager, `/iam/api-credentials/${id}/rotate`, {});
    expect(rotated.status, JSON.stringify(rotated.body)).toBe(200);
    const fresh = rotated.body.secret as string;
    secrets.push(fresh);
    expect(fresh).not.toBe(key);
    expect((await post(manager, `/iam/api-credentials/${id}/rotate`, {})).status).toBe(422);
    expect((await withKey(fresh, 'get', `/stock/on-hand?branchId=${branchId}`)).status).toBe(200);
    expect((await withKey(key, 'get', `/stock/on-hand?branchId=${branchId}`)).status).toBe(200);
    const revoked = await post(manager, `/iam/api-credentials/${rotated.body.credential.id as string}/revoke`, { reason: 'Shared by mistake in a chat' });
    expect(revoked.status).toBe(200);
    expect(revoked.body.revokedAt).not.toBeNull();
    expect((await withKey(fresh, 'get', `/stock/on-hand?branchId=${branchId}`)).status).toBe(401);
    clock.advanceBy(24 * 60 * 60_000 + 1_000);
    expect((await withKey(key, 'get', `/stock/on-hand?branchId=${branchId}`)).status).toBe(401);
  });

  it('never writes a key into a log line, an audit row, an idempotency row or the outbox', async () => {
    expect(secrets.length).toBeGreaterThanOrEqual(3);
    const logs = JSON.stringify(api.logLines());
    const audit = JSON.stringify((await admin().query("SELECT convert_from(after, 'UTF8') AS a, metadata FROM platform.audit_event WHERE module IN ('iam', 'api')")).rows);
    const stored = JSON.stringify((await admin().query('SELECT response_body FROM platform.idempotency_key')).rows);
    const outbox = JSON.stringify((await admin().query('SELECT payload FROM platform.outbox_message')).rows);
    for (const secret of secrets) {
      const part = secret.split('.')[1]!;
      for (const [where, text] of [['logs', logs], ['audit', audit], ['idempotency', stored], ['outbox', outbox]] as const) expect(text.includes(part), where).toBe(false);
    }
  });
});

