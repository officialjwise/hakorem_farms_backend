import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccessAdmin } from '../../../src/modules/iam';
import { totpAt } from '../../../src/modules/iam/domain/totp';
import { runWithRequestContext, type Actor } from '../../../src/platform/context/request-context';
import { dailyReport, reported } from '../../support/daily-report';
import { consolePost, createBranch, createUser, enrolAndLogin, relaxRateLimits, ROLE_IDS, SYSTEM_PRINCIPAL, testStartTime, type TestBranch, type TestUser } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * The Owner granted at the smoke-suite branch (B13 continued 2, ADR-0116, A-456). A grant needs a granter who holds the
 * role's every permission at the branch, so nobody can be granted at the test branch until the System grants the Owner
 * there: only the System may, only at a branch flagged as test, only for a person who is the Owner elsewhere, and once.
 * Every grant at the test branch is on the daily exception report as abuse case 85 (a person trading outside the
 * statutory sales report) as well as 16.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let dodowa: TestBranch;
let smoke: TestBranch;
let ownerUser: TestUser;
let managerUser: TestUser;

const SYSTEM: Actor = { principalId: SYSTEM_PRINCIPAL, kind: 'SYSTEM', displayName: 'System', realm: null, sessionId: null, steppedUpAt: null };

function bootstrap(actor: Actor, principalId: string, branchId: string) {
  // The System check throws before any promise exists, as bootstrapFirstOwner's does; the test reads both as a refusal.
  return runWithRequestContext({ correlationId: randomUUID(), ip: null, userAgent: 'test-branch owner test', actor }, async () =>
    api.app.get(AccessAdmin).bootstrapTestBranchOwner(actor, { principalId, branchId }),
  );
}

async function ownerGrantsAt(branchId: string, principalId: string): Promise<number> {
  const { rows } = await database
    .pool('admin')
    .query<{ n: number }>('SELECT count(*)::int AS n FROM iam.role_grant WHERE principal_id = $1 AND branch_id = $2 AND role_id = $3', [principalId, branchId, ROLE_IDS.OWNER]);
  return rows[0]!.n;
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock });
  dodowa = await createBranch(database, 'DDW');
  smoke = await createBranch(database, 'TST');
  await database.pool('admin').query('UPDATE mdm.branch SET is_test = true, version = version + 1 WHERE id = $1', [smoke.branchId]);
  ownerUser = await createUser(database, { name: 'Kwabena Owusu', grants: [{ role: 'OWNER', branchId: dodowa.branchId }] });
  managerUser = await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId: dodowa.branchId }] });
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('the Owner granted at the smoke-suite branch (ADR-0116)', () => {
  it('refuses any caller but the System, and writes nothing', async () => {
    const owner: Actor = { principalId: ownerUser.principalId, kind: 'USER', displayName: 'Kwabena Owusu', realm: 'STAFF', sessionId: null, steppedUpAt: clock.now() };
    await expect(bootstrap(owner, ownerUser.principalId, smoke.branchId)).rejects.toThrow(/SYSTEM principal only/);
    expect(await ownerGrantsAt(smoke.branchId, ownerUser.principalId)).toBe(0);
  });

  it('refuses a branch that is not the test branch, and an unknown one', async () => {
    const other = await createBranch(database, 'KPN');
    await expect(bootstrap(SYSTEM, ownerUser.principalId, other.branchId)).rejects.toThrow(/flagged as the test branch/);
    await expect(bootstrap(SYSTEM, ownerUser.principalId, randomUUID())).rejects.toThrow(/flagged as the test branch/);
    expect(await ownerGrantsAt(other.branchId, ownerUser.principalId)).toBe(0);
  });

  it('refuses a person who is not the Owner anywhere', async () => {
    await expect(bootstrap(SYSTEM, managerUser.principalId, smoke.branchId)).rejects.toThrow(/Owner at another branch/);
    expect(await ownerGrantsAt(smoke.branchId, managerUser.principalId)).toBe(0);
  });

  it('grants the Owner at the test branch once, audited as the System, and answers the same grant again', async () => {
    const first = await bootstrap(SYSTEM, ownerUser.principalId, smoke.branchId);
    expect(first.created).toBe(true);
    const second = await bootstrap(SYSTEM, ownerUser.principalId, smoke.branchId);
    expect(second).toEqual({ grantId: first.grantId, created: false });
    expect(await ownerGrantsAt(smoke.branchId, ownerUser.principalId)).toBe(1);
    const audit = await database
      .pool('admin')
      .query<{ actor_id: string; action: string }>("SELECT actor_id, action FROM platform.audit_event WHERE entity_type = 'RoleGrant' AND entity_id = $1", [first.grantId]);
    expect(audit.rows).toEqual([{ actor_id: SYSTEM_PRINCIPAL, action: 'PERMISSION_CHANGE' }]);
  });

  it('lets the Owner grant a smoke user at the test branch, and puts both grants on the report as abuse case 85', async () => {
    const owner = await enrolAndLogin(api.server, ownerUser, () => clock.now());
    const cashier = await createUser(database, { name: 'Smoke Cashier' });
    await consolePost(api.server, owner, '/v1/auth/step-up').send({ code: await nextCode(owner.secret) });
    const granted = await consolePost(api.server, owner, '/v1/iam/grants').send({ principalId: cashier.principalId, roleId: ROLE_IDS.CASHIER, branchId: smoke.branchId });
    expect(granted.status, JSON.stringify(granted.body)).toBe(201);

    const items = await dailyReport(api, database, { clock, branchId: smoke.branchId });
    reported(items, { kind: 'PERMISSION_CHANGE', abuseCase: 85, actorId: SYSTEM_PRINCIPAL, sourceKind: 'GRANT_GRANTED' });
    const byOwner = reported(items, { kind: 'PERMISSION_CHANGE', abuseCase: 85, actorId: ownerUser.principalId, sourceKind: 'GRANT_GRANTED' });
    expect(byOwner.abuseCases).toEqual([16, 85]);
    expect(byOwner.summary).toContain('at the smoke-test branch');

    // A grant at an ordinary branch stays case 16 alone.
    const dodowaItems = await dailyReport(api, database, { clock, branchId: dodowa.branchId });
    expect(dodowaItems.filter((i) => i.kind === 'PERMISSION_CHANGE').every((i) => !i.abuseCases.includes(85))).toBe(true);
  });
});

/** A fresh one-time code for the step-up: the clock moves to the next 30-second step so the code is not a replay. */
async function nextCode(secret: Buffer): Promise<string> {
  clock.advanceBy(30_000);
  return totpAt(secret, Math.floor(clock.now().getTime() / 1000));
}
