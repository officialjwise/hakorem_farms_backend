import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runAsSystem } from '../../../src/platform/context/request-context';
import { Retention } from '../../../src/modules/aud';
import { dailyReport } from '../../support/daily-report';
import { consoleGet, consolePatch, consolePost, createBranch, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type RoleCode, type TestSession, type TestUser } from '../../support/iam';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * Retention and data-subject requests (FR-AUD-009, FR-AUD-010, ADR-0121, abuse cases 86 to 88). Every operation is the
 * Owner's and the Accountant's alone, and changing a retention policy the Owner's; every other role, a customer and an
 * integration's key are refused. Nothing is released or changed before a person records the requester's identity; an
 * export is one CONFIDENTIAL file behind a step-up; a deletion waits for a different person and then anonymises the
 * customer, closes the login and destroys the keys, leaving every financial, stock, audit and document row as it was.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let branchId: string;
let ownerUser: TestUser;
let owner: TestSession;
let accountantUser: TestUser;
let accountant: TestSession;
let shopperUser: TestUser;
let shopper: TestSession;
const wrong = new Map<string, TestSession>();
const admin = () => database.pool('admin');
const get = (session: TestSession, path: string) => consoleGet(api.server, session, `/v1${path}`);
const post = (session: TestSession, path: string, body: object = {}, key = randomUUID()) => consolePost(api.server, session, `/v1${path}`, key).send(body);
const patch = (session: TestSession, path: string, body: object, key = randomUUID()) => consolePatch(api.server, session, `/v1${path}`, key).send(body);
const POLICY = { customerProfile: '01900000-0000-7000-8000-000000000706', financial: '01900000-0000-7000-8000-000000000701', idempotency: '01900000-0000-7000-8000-000000000708' };
const STATUTORY = ['AUDIT_EVENT', 'DELIVERY_EVIDENCE', 'FINANCIAL_DOCUMENT', 'ORDER_HISTORY', 'STOCK_RECORD'];

async function customer(name: string, phone: string): Promise<string> {
  const created = await post(owner, '/customers', { kind: 'INDIVIDUAL', name, phone, email: `${name.split(' ')[0]!.toLowerCase()}@example.com`, tin: 'P0012345678' });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.id as string;
  const address = await post(owner, `/customers/${id}/addresses`, { label: 'Home', recipientName: name, recipientPhone: phone, line1: 'Behind the Methodist church', area: 'Dodowa', city: 'Dodowa', region: 'Greater Accra', directions: 'Blue gate' });
  expect(address.status, JSON.stringify(address.body)).toBe(201);
  return id;
}

async function logged(kind: string, subjectId: string, by: TestSession = owner): Promise<string> {
  const response = await post(by, '/compliance/data-requests', { kind, subjectType: 'CUSTOMER', subjectId, receivedVia: 'Phone call to the farm office', receivedAt: new Date(clock.now().getTime() - 3_600_000).toISOString() });
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return response.body.id as string;
}

async function verified(id: string, by: TestSession = owner): Promise<void> {
  const response = await post(by, `/compliance/data-requests/${id}/verify-identity`, { method: 'PHOTO_ID_IN_PERSON', note: 'Ghana card seen at the counter' });
  expect(response.status, JSON.stringify(response.body)).toBe(200);
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '864000' } });
  branchId = (await createBranch(database, 'DDW')).branchId;
  ownerUser = await createUser(database, { name: 'Ama Owusu', grants: [{ role: 'OWNER', branchId }] });
  owner = await enrolAndLogin(api.server, ownerUser, () => clock.now());
  accountantUser = await createUser(database, { name: 'Yaw Agyeman', grants: [{ role: 'ACCOUNTANT', branchId }] });
  accountant = await enrolAndLogin(api.server, accountantUser, () => clock.now());
  wrong.set('MANAGER', await enrolAndLogin(api.server, await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] }), () => clock.now()));
  for (const role of ['STOREKEEPER', 'CASHIER', 'SALES', 'DRIVER', 'FARM_HAND'] as const satisfies readonly RoleCode[]) {
    wrong.set(role, await login(api.server, await createUser(database, { name: `Wrong ${role.toLowerCase()}`, grants: [{ role, branchId }] })));
  }
  shopperUser = await createUser(database, { name: 'Abena Kyei', realm: 'CUSTOMER' });
  shopper = await login(api.server, shopperUser);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('who may handle retention and data-subject requests', () => {
  it("refuses every operation to every other role with 403, and to a customer's session with 401", async () => {
    const someId = randomUUID();
    const subject = randomUUID();
    for (const [role, session] of [...wrong, ['CUSTOMER', shopper] as const]) {
      const answers = [
        await get(session, '/compliance/retention-policies'),
        await patch(session, `/compliance/retention-policies/${POLICY.customerProfile}`, { version: 1, retainMonths: 24 }),
        await get(session, '/compliance/data-requests'),
        await post(session, '/compliance/data-requests', { kind: 'EXPORT', subjectType: 'CUSTOMER', subjectId: subject, receivedVia: 'Phone', receivedAt: clock.now().toISOString() }),
        await get(session, `/compliance/data-requests/${someId}`),
        await post(session, `/compliance/data-requests/${someId}/verify-identity`, { method: 'PHOTO_ID_IN_PERSON', note: 'seen' }),
        await post(session, `/compliance/data-requests/${someId}/process`),
        await post(session, `/compliance/data-requests/${someId}/reject`, { reason: 'no' }),
      ];
      const refused = role === 'CUSTOMER' ? 401 : 403;
      expect(answers.map((a) => a.status), role).toEqual(Array(8).fill(refused));
    }
    expect((await admin().query('SELECT 1 FROM aud.data_subject_request')).rows).toHaveLength(0);
  });

  it("lets the Accountant read the policies but refuses it a change, which is the Owner's alone", async () => {
    expect((await get(accountant, '/compliance/retention-policies')).status).toBe(200);
    const refused = await patch(accountant, `/compliance/retention-policies/${POLICY.customerProfile}`, { version: 1, retainMonths: 24 });
    expect(refused.status, JSON.stringify(refused.body)).toBe(403);
  });

  it("refuses a staff member the customer's own request", async () => {
    expect((await post(owner, '/me/data-requests', { kind: 'EXPORT' })).status).toBe(401);
  });
});

describe('the retention policies', () => {
  it('lists the eleven seeded policies by category, a page at a time', async () => {
    const first = await get(owner, '/compliance/retention-policies?limit=6');
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(first.body.page.hasMore).toBe(true);
    const rest = await get(owner, `/compliance/retention-policies?limit=6&cursor=${encodeURIComponent(first.body.page.nextCursor as string)}`);
    const all = [...first.body.data, ...rest.body.data] as { dataCategory: string; retainMonths: number; blocksDeletionRequest: boolean; actionAfter: string }[];
    expect(all).toHaveLength(11);
    expect(all.filter((p) => p.blocksDeletionRequest).map((p) => p.dataCategory)).toEqual(STATUTORY);
    expect(all.filter((p) => p.blocksDeletionRequest).every((p) => p.retainMonths >= 84 && p.actionAfter === 'ARCHIVE_OFFLINE')).toBe(true);
  });

  it('refuses a statutory category below 84 months or purged, here and in the database (abuse case 88)', async () => {
    const shorter = await patch(owner, `/compliance/retention-policies/${POLICY.financial}`, { version: 1, retainMonths: 12 });
    expect(shorter.status, JSON.stringify(shorter.body)).toBe(422);
    expect(shorter.body.error.code).toBe('RETENTION_POLICY_INVALID');
    expect(shorter.body.error.details[0].code).toBe('STATUTORY_MINIMUM');
    const purged = await patch(owner, `/compliance/retention-policies/${POLICY.financial}`, { version: 1, actionAfter: 'PURGE' });
    expect(purged.body.error.details[0].code).toBe('STATUTORY_ACTION');
    await expect(admin().query("UPDATE aud.retention_policy SET retain_months = 12, version = version + 1 WHERE data_category = 'FINANCIAL_DOCUMENT'")).rejects.toMatchObject({ constraint: 'ck_retention_policy_statutory' });
    await expect(admin().query("UPDATE aud.retention_policy SET blocks_deletion_request = false, version = version + 1 WHERE data_category = 'FINANCIAL_DOCUMENT'")).rejects.toMatchObject({ constraint: 'ck_retention_policy_fixed' });
  });

  it('lets the Owner shorten a policy at the version read, audited and on the daily exception report as URGENT', async () => {
    const stale = await patch(owner, `/compliance/retention-policies/${POLICY.customerProfile}`, { version: 7, retainMonths: 24 });
    expect(stale.status).toBe(409);
    const missing = await patch(owner, `/compliance/retention-policies/${randomUUID()}`, { version: 1, retainMonths: 24 });
    expect(missing.status).toBe(404);
    const key = randomUUID();
    const changed = await patch(owner, `/compliance/retention-policies/${POLICY.customerProfile}`, { version: 1, retainMonths: 24 }, key);
    expect(changed.status, JSON.stringify(changed.body)).toBe(200);
    expect(changed.body).toMatchObject({ dataCategory: 'CUSTOMER_PROFILE', retainMonths: 24, version: 2 });
    // The same key and body answer the stored response, and nothing is changed or audited twice.
    const replayed = await patch(owner, `/compliance/retention-policies/${POLICY.customerProfile}`, { version: 1, retainMonths: 24 }, key);
    expect(replayed.status).toBe(200);
    expect(replayed.body).toEqual(changed.body);
    expect((await admin().query("SELECT count(*)::int AS n FROM platform.audit_event WHERE action = 'RETENTION_POLICY_CHANGED'")).rows[0].n).toBe(1);
    const items = await dailyReport(api, database, { clock, branchId });
    expect(items.find((i) => i.kind === 'DATA_PROTECTION' && i.sourceKind === 'RETENTION_POLICY_CHANGED')).toMatchObject({ severity: 'URGENT', abuseCases: [88], actor: { id: ownerUser.principalId } });
  });

  it('runs the retention job: purges idempotency keys past their policy, records the run, and every other target finds nothing to do', async () => {
    const old = new Date(clock.now().getTime() - 40 * 86_400_000);
    await admin().query(
      `INSERT INTO platform.idempotency_key (id, scope, key, principal_id, request_hash, status, response_status, response_body, created_at, expires_at)
       VALUES ($1, 'test:old', $2, $3, decode(repeat('ab', 32), 'hex'), 'COMPLETED', 200, 'null', $4, $5)`,
      [randomUUID(), randomUUID(), ownerUser.principalId, old, new Date(old.getTime() + 72 * 3_600_000)],
    );
    const result = await runAsSystem({ principalId: SYSTEM_PRINCIPAL, displayName: 'Scheduler' }, randomUUID(), () => api.app.get(Retention).run({ kind: 'SYSTEM', principalId: SYSTEM_PRINCIPAL }));
    // Every PURGE or ANONYMISE policy has a target since B13 continued 6 (ADR-0122); here only the old key is past its period.
    expect(Object.fromEntries(result.ran.map((r) => [r.category, r.rows]))).toEqual({ CART: 0, CUSTOMER_PROFILE: 0, IDEMPOTENCY_KEY: 1, NOTIFICATION_BODY: 0, SESSION: 0, STAFF_ACCOUNT: 0 });
    expect(result.untargeted).toEqual([]);
    expect((await admin().query("SELECT 1 FROM platform.idempotency_key WHERE scope = 'test:old'")).rows).toHaveLength(0);
    const runs = await admin().query<{ rows_affected: number }>('SELECT rows_affected FROM aud.retention_run WHERE retention_policy_id = $1', [POLICY.idempotency]);
    expect(runs.rows).toEqual([{ rows_affected: 1 }]);
    await expect(admin().query('UPDATE aud.retention_run SET rows_affected = 0')).rejects.toThrow();
    await expect(admin().query('DELETE FROM aud.retention_run')).rejects.toThrow();
  });
});

describe('a data-subject export (abuse case 86)', () => {
  it('releases nothing before identity is recorded, then one CONFIDENTIAL file of what is held, on the report as BULK_EXPORT', async () => {
    const subject = await customer('Kwame Asante', '+233244000101');
    const id = await logged('EXPORT', subject);
    const early = await post(owner, `/compliance/data-requests/${id}/process`);
    expect(early.status).toBe(422);
    expect(early.body.error.details[0].code).toBe('IDENTITY_NOT_VERIFIED');
    await verified(id);
    const done = await post(owner, `/compliance/data-requests/${id}/process`);
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    expect(done.body).toMatchObject({ status: 'COMPLETED', kind: 'EXPORT', subject: { id: subject, displayName: 'Kwame Asante' }, identityVerifiedBy: { id: ownerUser.principalId } });
    expect(done.body.requestNo).toMatch(/^DSR-\d{4}-DDW-\d{6}$/);
    const file = await admin().query<{ classification: string; purpose: string }>('SELECT classification, purpose FROM platform.stored_file WHERE id = $1', [done.body.exportFileId]);
    expect(file.rows).toEqual([{ classification: 'CONFIDENTIAL', purpose: 'EXPORT' }]);
    const items = await dailyReport(api, database, { clock, branchId });
    expect(items.find((i) => i.kind === 'BULK_EXPORT' && i.subjectDocument?.id === id)).toMatchObject({ severity: 'REVIEW', abuseCases: [9, 86] });
    const audit = await admin().query<{ after: unknown; metadata: Record<string, unknown> }>("SELECT after, metadata FROM platform.audit_event WHERE entity_id = $1 AND action = 'EXPORT'", [id]);
    expect(JSON.stringify(audit.rows)).not.toContain('Kwame');
  });

  it('refuses a request for a subject the farm does not hold, in the future, a second open one, or a type not handled', async () => {
    const unknown = await post(owner, '/compliance/data-requests', { kind: 'EXPORT', subjectType: 'CUSTOMER', subjectId: randomUUID(), receivedVia: 'Email', receivedAt: clock.now().toISOString() });
    expect(unknown.body.error.details[0].code).toBe('SUBJECT_UNKNOWN');
    const subject = await customer('Efua Mensah', '+233244000102');
    const future = await post(owner, '/compliance/data-requests', { kind: 'EXPORT', subjectType: 'CUSTOMER', subjectId: subject, receivedVia: 'Email', receivedAt: new Date(clock.now().getTime() + 86_400_000).toISOString() });
    expect(future.body.error.details[0].code).toBe('RECEIVED_IN_FUTURE');
    await logged('CORRECTION', subject);
    const again = await post(owner, '/compliance/data-requests', { kind: 'CORRECTION', subjectType: 'CUSTOMER', subjectId: subject, receivedVia: 'Email', receivedAt: clock.now().toISOString() });
    expect(again.status).toBe(422);
    expect(again.body.error.details[0].code).toBe('ALREADY_OPEN');
    const supplier = await post(owner, '/compliance/data-requests', { kind: 'EXPORT', subjectType: 'SUPPLIER', subjectId: randomUUID(), receivedVia: 'Email', receivedAt: clock.now().toISOString() });
    expect(supplier.body.error.details[0].code).toBe('SUBJECT_TYPE_NOT_HANDLED');
  });

  it('rejects a request with its reason, finally', async () => {
    const id = await logged('EXPORT', await customer('Kojo Badu', '+233244000103'));
    const rejected = await post(owner, `/compliance/data-requests/${id}/reject`, { reason: 'The caller could not answer the account questions' });
    expect(rejected.status, JSON.stringify(rejected.body)).toBe(200);
    expect(rejected.body).toMatchObject({ status: 'REJECTED', rejectionReason: 'The caller could not answer the account questions' });
    expect((await post(owner, `/compliance/data-requests/${id}/verify-identity`, { method: 'PHOTO_ID_IN_PERSON', note: 'late' })).body.error.details[0].code).toBe('NOT_OPEN');
    await expect(admin().query("UPDATE aud.data_subject_request SET note = 'changed', version = version + 1 WHERE id = $1", [id])).rejects.toThrow();
  });
});

describe('a data-subject deletion (abuse case 87)', () => {
  it('waits for a different person, then anonymises the customer and their login, destroys the keys and keeps every statutory row', async () => {
    const subject = await customer('Adjoa Frimpong', '+233244000104');
    await admin().query('UPDATE mdm.customer SET principal_id = $2, version = version + 1 WHERE id = $1', [subject, shopperUser.principalId]);
    const auditRows = Number((await admin().query<{ n: string }>('SELECT count(*) AS n FROM platform.audit_event')).rows[0]!.n);
    const id = await logged('DELETION', subject, accountant);
    await verified(id, accountant);
    const asked = await post(accountant, `/compliance/data-requests/${id}/process`);
    expect(asked.status, JSON.stringify(asked.body)).toBe(202);
    expect(asked.body).toMatchObject({ status: 'PENDING_APPROVAL', kind: 'DATA_DELETION', subject: { id, docType: 'DATA_SUBJECT_REQUEST' } });
    const approvalId = asked.body.approvalRequestId as string;
    const self = await post(accountant, `/iam/approvals/${approvalId}/approve`, { reason: 'Checked' });
    expect(self.status, JSON.stringify(self.body)).toBe(422);
    expect(self.body.error.code).toBe('MAKER_CANNOT_CHECK');
    for (const role of ['MANAGER', 'CASHIER'] as const) expect((await post(wrong.get(role)!, `/iam/approvals/${approvalId}/approve`, { reason: 'Checked' })).status, role).toBe(403);
    expect((await get(owner, `/customers/${subject}`)).body.name).toBe('Adjoa Frimpong');
    const approved = await post(owner, `/iam/approvals/${approvalId}/approve`, { reason: 'Identity and request checked' });
    expect(approved.status, JSON.stringify(approved.body)).toBe(200);

    const request = await get(owner, `/compliance/data-requests/${id}`);
    expect(request.body).toMatchObject({ status: 'COMPLETED', subject: { id: subject, displayName: 'Erased customer' } });
    expect([...(request.body.retainedCategories as string[])].sort()).toEqual(STATUTORY);
    const master = await admin().query('SELECT name, phone_e164, phone_hash, email, tin_enc, marketing_consent_at, status FROM mdm.customer WHERE id = $1', [subject]);
    expect(master.rows).toEqual([{ name: 'Erased customer', phone_e164: null, phone_hash: null, email: null, tin_enc: null, marketing_consent_at: null, status: 'ANONYMISED' }]);
    const addresses = await admin().query<{ recipient_name: string; directions: string | null; deleted: boolean }>('SELECT recipient_name, directions, deleted_at IS NOT NULL AS deleted FROM mdm.customer_address WHERE customer_id = $1', [subject]);
    expect(addresses.rows).toEqual([{ recipient_name: 'Erased', directions: null, deleted: true }]);
    const login = await admin().query("SELECT p.status, p.display_name, u.phone_e164, u.password_hash, u.deleted_at IS NOT NULL AS deleted FROM iam.principal p JOIN iam.user_account u ON u.principal_id = p.id WHERE p.id = $1", [shopperUser.principalId]);
    expect(login.rows).toEqual([{ status: 'DISABLED', display_name: 'Erased customer', phone_e164: null, password_hash: null, deleted: true }]);
    expect((await admin().query('SELECT 1 FROM iam.session WHERE principal_id = $1 AND revoked_at IS NULL', [shopperUser.principalId])).rows).toHaveLength(0);
    const keys = await admin().query<{ subject_id: string; wrapped: boolean }>("SELECT subject_id, wrapped_key IS NOT NULL AS wrapped FROM platform.subject_key WHERE subject_type = 'CUSTOMER' AND subject_id = ANY($1)", [[subject, shopperUser.principalId]]);
    expect(keys.rows.length).toBeGreaterThan(0);
    expect(keys.rows.every((k) => !k.wrapped)).toBe(true);
    // The audit log only grew: no row was deleted or rewritten.
    expect(Number((await admin().query<{ n: string }>('SELECT count(*) AS n FROM platform.audit_event')).rows[0]!.n)).toBeGreaterThan(auditRows);
    // A second request for an erased subject is refused.
    const again = await post(owner, '/compliance/data-requests', { kind: 'EXPORT', subjectType: 'CUSTOMER', subjectId: subject, receivedVia: 'Email', receivedAt: clock.now().toISOString() });
    expect(again.body.error.details[0].code).toBe('SUBJECT_ERASED');

    const items = await dailyReport(api, database, { clock, branchId });
    const mine = items.filter((i) => i.kind === 'DATA_PROTECTION' && i.subjectDocument?.id === id);
    expect(mine.map((i) => i.sourceKind).sort()).toEqual(['DATA_SUBJECT_ERASED', 'DATA_SUBJECT_ERASURE_REQUESTED']);
    expect(mine.every((i) => i.abuseCases.includes(87))).toBe(true);
    expect(JSON.stringify(mine)).not.toContain('Adjoa');
  });

  it('returns a refused deletion to VERIFYING, the customer untouched', async () => {
    const subject = await customer('Yaa Asantewaa', '+233244000105');
    const id = await logged('DELETION', subject);
    await verified(id);
    const asked = await post(owner, `/compliance/data-requests/${id}/process`);
    const refused = await post(accountant, `/iam/approvals/${asked.body.approvalRequestId as string}/reject`, { reason: 'The account still owes money' });
    expect(refused.status, JSON.stringify(refused.body)).toBe(200);
    expect((await get(owner, `/compliance/data-requests/${id}`)).body.status).toBe('VERIFYING');
    expect((await get(owner, `/customers/${subject}`)).body.name).toBe('Yaa Asantewaa');
  });
});

describe("the customer's own request", () => {
  it('is logged for the staff as received from the storefront, answers only that it was received, and is not doubled', async () => {
    const other = await createUser(database, { name: 'Nana Ama Serwaa', realm: 'CUSTOMER' });
    const session = await login(api.server, other);
    const subject = await customer('Nana Ama Serwaa', '+233244000106');
    await admin().query('UPDATE mdm.customer SET principal_id = $2, version = version + 1 WHERE id = $1', [subject, other.principalId]);
    const mine = await post(session, '/me/data-requests', { kind: 'EXPORT' });
    expect(mine.status, JSON.stringify(mine.body)).toBe(202);
    expect(Object.keys(mine.body).sort()).toEqual(['message', 'status']);
    const again = await post(session, '/me/data-requests', { kind: 'EXPORT' });
    expect(again.body.error.details[0].code).toBe('ALREADY_OPEN');
    const listed = await get(accountant, '/compliance/data-requests?status=RECEIVED&kind=EXPORT');
    expect((listed.body.data as { subject: { id: string }; receivedVia: string }[]).find((r) => r.subject.id === subject)).toMatchObject({ receivedVia: 'Storefront account' });
  });

  it('pages the requests newest first, one at a time, each once, and answers 404 for an unknown request', async () => {
    const seen: string[] = [];
    let page = await get(owner, '/compliance/data-requests?limit=1');
    expect(page.body.page).toMatchObject({ limit: 1, hasMore: true });
    while (true) {
      seen.push(...(page.body.data as { id: string }[]).map((r) => r.id));
      if (!page.body.page.hasMore) break;
      page = await get(owner, `/compliance/data-requests?limit=1&cursor=${encodeURIComponent(page.body.page.nextCursor as string)}`);
    }
    const all = await get(owner, '/compliance/data-requests?limit=100');
    expect(seen).toEqual((all.body.data as { id: string }[]).map((r) => r.id));
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.length).toBeGreaterThan(1);
    expect((await get(owner, `/compliance/data-requests/${randomUUID()}`)).status).toBe(404);
  });
});
