import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../../src/platform/context/request-context';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { stepUp, type TotpSession } from '../../support/fin';
import { consoleGet, consolePatch, consolePost, createBranch, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type TestSession, type TestUser } from '../../support/iam';
import { issueInvoice } from '../../support/pay';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/**
 * A payment's waiting approval, on the payment and on its check (CR-067, A-429, A-430). `getPayment` and
 * `getReconciliationBreak` answer `pendingApproval` to every caller who may read them, in the contract's
 * `PendingApproval` shape: a waiting reversal on the payment and on a check about it; a waiting resolution on the check
 * and on its payment; its own first when both wait; null once approved, rejected or cancelled; `EXPIRED` past
 * `expiresAt`. `waitsOn` names the approving permission and the roles that hold it at the branch through someone other
 * than the requester, never a person. A Cashier reads the field but cannot open the request (no `iam.approval.read`).
 * Every expected value is read by SQL from IAM's and PAY's own rows, never from the answer under test.
 */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let branchId: string;
const sessions = new Map<string, TestSession>();
const users = new Map<string, TestUser>();
const ids = new Map<string, string>();
const id = (name: string) => ids.get(name)!;
const admin = () => database.pool('admin');
const as = (who: string) => sessions.get(who)!;
const post = (who: string, path: string, body: object = {}, key: string = randomUUID()) => consolePost(api.server, as(who), `/v1${path}`, key).send(body);
const get = (who: string, path: string) => consoleGet(api.server, as(who), `/v1${path}`);
const step = (who: string) => stepUp(api.server, as(who) as TotpSession, clock);
const actorOf = (who: string): Actor => ({ principalId: users.get(who)!.principalId, kind: 'USER', displayName: who, realm: 'STAFF', sessionId: null, steppedUpAt: null });
const PAYMENT_READERS = ['owner', 'manager', 'accountant', 'cashier', 'sales'];
const BREAK_READERS = ['owner', 'manager', 'accountant'];
const HOUR = 3_600_000;

/** A cheque of the amount, allocated to a fresh invoice for it: PENDING until the bank clears it, and reversible as dishonoured. */
async function cheque(amount: number): Promise<string> {
  const invoice = await issueInvoice(api, actorOf('accountant'), clock, { branchId, customerId: id('tema'), productId: id('goat') }, BigInt(amount));
  const body = { id: randomUUID(), paymentMethodId: id('CHEQUE'), amountPesewas: amount, customerId: id('tema'), bankAccountId: id('gcb'), externalReference: `CHQ-${randomUUID().slice(0, 6)}`, receivedAt: clock.now().toISOString(), allocations: [{ billingDocumentId: invoice.id, amountPesewas: amount }] };
  const recorded = await post('accountant', '/payments', body);
  expect(recorded.status, JSON.stringify(recorded.body)).toBe(201);
  return body.id;
}

/** A check about the payment, as reconciliation raises one (the break queue's own table). */
async function checkAbout(paymentId: string, amount: number): Promise<string> {
  const breakId = randomUUID();
  await admin().query(
    `INSERT INTO pay.reconciliation_break (id, branch_id, kind, payment_id, amount_pesewas, details, raised_at, created_by, updated_by)
     VALUES ($1, $2, 'UNMATCHED_PAYMENT', $3, $4, '{}', $5, $6, $6)`,
    [breakId, branchId, paymentId, amount, clock.now(), SYSTEM_PRINCIPAL],
  );
  return breakId;
}

/** What the contract's `PendingApproval` must say, read from IAM's request row and the role grants. */
async function expected(approvalRequestId: string, action: string, roleCodes: string[]): Promise<Record<string, unknown>> {
  const { rows } = await admin().query<{ kind: string; summary: string; amount: string | null; requested_by: string; name: string; requested_at: Date; expires_at: Date | null; permission: string }>(
    `SELECT a.kind, a.summary, a.amount_pesewas::text AS amount, a.requested_by, p.display_name AS name, a.requested_at, a.expires_at, ap.approver_permission AS permission
       FROM iam.approval_request a JOIN iam.principal p ON p.id = a.requested_by
       JOIN iam.approval_policy ap ON ap.kind = a.kind AND ap.branch_id IS NULL AND ap.deleted_at IS NULL
      WHERE a.id = $1`,
    [approvalRequestId],
  );
  const r = rows[0]!;
  return {
    approvalRequestId,
    kind: r.kind,
    status: r.expires_at !== null && r.expires_at.getTime() <= clock.now().getTime() ? 'EXPIRED' : 'PENDING',
    action,
    summary: r.summary,
    amountPesewas: r.amount === null ? null : Number(r.amount),
    currency: 'GHS',
    requestedBy: { id: r.requested_by, displayName: r.name },
    requestedAt: r.requested_at.toISOString(),
    expiresAt: r.expires_at?.toISOString() ?? null,
    waitsOn: { permission: r.permission, roleCodes, requesterCanDecide: false },
  };
}

async function onPayment(paymentId: string, who = 'cashier'): Promise<unknown> {
  const read = await get(who, `/payments/${paymentId}`);
  expect(read.status, JSON.stringify(read.body)).toBe(200);
  return read.body.pendingApproval;
}

async function onBreak(breakId: string, who = 'accountant'): Promise<unknown> {
  const read = await get(who, `/reconciliation/breaks/${breakId}`);
  expect(read.status, JSON.stringify(read.body)).toBe(200);
  return read.body.pendingApproval;
}

async function decide(who: string, approvalRequestId: string, decision: 'approve' | 'reject'): Promise<void> {
  await step(who);
  const decided = await post(who, `/iam/approvals/${approvalRequestId}/${decision}`, { reason: decision === 'approve' ? 'Seen the bank letter' : 'Not yet: ask the bank first' });
  expect(decided.status, JSON.stringify(decided.body)).toBe(200);
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  branchId = (await admin().query<{ id: string }>("SELECT id FROM mdm.branch WHERE code = 'DDW'")).rows[0]!.id;
  for (const [name, sql, value] of [
    ['tema', 'SELECT id FROM mdm.customer WHERE name = $1', 'Tema Cold Store Ltd (SEED)'],
    ['goat', 'SELECT id FROM mdm.product WHERE sku = $1', 'LIV-0004'],
    ['gcb', 'SELECT id FROM fin.bank_account WHERE name = $1', 'GCB current account (SEED)'],
    ['CHEQUE', 'SELECT id FROM mdm.payment_method WHERE code = $1', 'CHEQUE'],
  ] as const) {
    ids.set(name, (await admin().query<{ id: string }>(sql, [value])).rows[0]!.id);
  }
  for (const [who, name, role, privileged] of [
    ['owner', 'Kwabena Owusu', 'OWNER', true],
    ['manager', 'Akosua Boateng', 'MANAGER', true],
    ['accountant', 'Yaw Agyeman', 'ACCOUNTANT', true],
    ['cashier', 'Adwoa Darko', 'CASHIER', false],
    ['sales', 'Kofi Mensah', 'SALES', false],
    ['storekeeper', 'Kwesi Ofori', 'STOREKEEPER', false],
  ] as const) {
    const user = await createUser(database, { name, grants: [{ role, branchId }] });
    users.set(who, user);
    sessions.set(who, privileged ? await enrolAndLogin(api.server, user, () => clock.now()) : await login(api.server, user));
  }
  // The seeded farm keeps cheques off until the owner decides (A-115): the Owner turns them on.
  const { rows } = await admin().query<{ version: number }>("SELECT version FROM mdm.payment_method WHERE code = 'CHEQUE'");
  const enabled = await consolePatch(api.server, as('owner'), `/v1/payment-methods/${id('CHEQUE')}`).send({ version: rows[0]!.version, isEnabled: true });
  expect(enabled.status, JSON.stringify(enabled.body)).toBe(200);
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('a waiting reversal shows on the payment and on a check about it (CR-067)', () => {
  it('is null while nothing waits, on the payment, the check and the list, for every reader', async () => {
    const paymentId = await cheque(100_000);
    ids.set('p1', paymentId);
    ids.set('b1', await checkAbout(paymentId, 100_000));
    for (const who of PAYMENT_READERS) expect(await onPayment(paymentId, who), who).toBeNull();
    for (const who of BREAK_READERS) expect(await onBreak(id('b1'), who), who).toBeNull();
    const listed = await get('accountant', '/payments');
    expect((listed.body.data as { id: string; pendingApproval: unknown }[]).find((p) => p.id === paymentId)).toMatchObject({ pendingApproval: null });
  });

  it('names the waiting reversal to every reader of the payment and of the check: what, by whom, when, and the roles of someone else who can decide it', async () => {
    const asked = await post('manager', `/payments/${id('p1')}/reverse`, { reasonCode: 'CHEQUE_DISHONOURED', note: 'Returned by Fidelity Bank: insufficient funds' });
    expect(asked.status, JSON.stringify(asked.body)).toBe(202);
    ids.set('a1', asked.body.approvalRequestId as string);
    // The seeded farm's other Managers and the Owners at the branch can decide it; the asking Manager cannot.
    const want = await expected(id('a1'), 'REVERSE_OTHER', ['MANAGER', 'OWNER']);
    expect(want).toMatchObject({ kind: 'PAYMENT_REVERSAL', amountPesewas: 100_000, requestedBy: { id: users.get('manager')!.principalId, displayName: 'Akosua Boateng' }, waitsOn: { permission: 'pay.reversal.approve' } });
    for (const who of PAYMENT_READERS) expect(await onPayment(id('p1'), who), who).toEqual(want);
    for (const who of BREAK_READERS) expect(await onBreak(id('b1'), who), who).toEqual(want);
    const listed = await get('cashier', '/payments');
    expect((listed.body.data as { id: string; pendingApproval: unknown }[]).find((p) => p.id === id('p1'))!.pendingApproval).toEqual(want);
    const checks = await get('accountant', '/reconciliation/breaks?status=OPEN&kind=UNMATCHED_PAYMENT');
    expect((checks.body.data as { id: string; pendingApproval: unknown }[]).find((b) => b.id === id('b1'))!.pendingApproval).toEqual(want);
  });

  it('opens nothing for a reader without iam.approval.read, who still sees the field', async () => {
    expect(await onPayment(id('p1'), 'sales')).toMatchObject({ approvalRequestId: id('a1') });
    for (const who of ['cashier', 'sales']) {
      expect((await get(who, `/iam/approvals/${id('a1')}`)).status, who).toBe(403);
      expect((await get(who, '/iam/approvals?status=PENDING')).status, who).toBe(403);
    }
    // A reader who may not read the payment gets neither.
    expect((await get('storekeeper', `/payments/${id('p1')}`)).status).toBe(403);
    expect((await get('accountant', `/iam/approvals/${id('a1')}`)).status).toBe(200);
  });

  it('is null again once approved, and the payment shows its outcome as before', async () => {
    await decide('owner', id('a1'), 'approve');
    const read = await get('cashier', `/payments/${id('p1')}`);
    expect(read.body).toMatchObject({ status: 'FAILED', pendingApproval: null });
    expect(await onBreak(id('b1'))).toBeNull();
  });
});

describe('a waiting resolution shows on the check and on its payment (CR-067)', () => {
  it('names it on both, and is null once rejected and once its maker cancels it', async () => {
    const paymentId = await cheque(45_000);
    ids.set('p2', paymentId);
    ids.set('b2', await checkAbout(paymentId, 45_000));
    const asked = await post('accountant', `/reconciliation/breaks/${id('b2')}/resolve`, { note: 'The customer’s cheque is the payment Paystack never saw' });
    expect(asked.status, JSON.stringify(asked.body)).toBe(202);
    const want = await expected(asked.body.approvalRequestId as string, 'RESOLVE', ['MANAGER', 'OWNER']);
    expect(want).toMatchObject({ kind: 'RECONCILIATION_BREAK', amountPesewas: 45_000, waitsOn: { permission: 'pay.reconciliation.approve' } });
    for (const who of BREAK_READERS) expect(await onBreak(id('b2'), who), who).toEqual(want);
    for (const who of PAYMENT_READERS) expect(await onPayment(paymentId, who), who).toEqual(want);
    await decide('manager', asked.body.approvalRequestId as string, 'reject');
    expect([await onBreak(id('b2')), await onPayment(paymentId)]).toEqual([null, null]);
    const again = await post('accountant', `/reconciliation/breaks/${id('b2')}/resolve`, { note: 'Asked the bank: the cheque is the payment' });
    expect(again.status, JSON.stringify(again.body)).toBe(202);
    expect(await onPayment(paymentId)).toMatchObject({ approvalRequestId: again.body.approvalRequestId, status: 'PENDING' });
    const cancelled = await post('accountant', `/iam/approvals/${again.body.approvalRequestId as string}/cancel`, { reason: 'Asked too early' });
    expect(cancelled.status, JSON.stringify(cancelled.body)).toBe(200);
    expect([await onBreak(id('b2')), await onPayment(paymentId)]).toEqual([null, null]);
    expect((await get('accountant', `/reconciliation/breaks/${id('b2')}`)).body).toMatchObject({ status: 'OPEN', resolvedBy: null });
  });

  it('shows each record’s own first when a reversal and a resolution both wait', async () => {
    const resolution = await post('accountant', `/reconciliation/breaks/${id('b2')}/resolve`, { note: 'The cheque is the payment' });
    expect(resolution.status, JSON.stringify(resolution.body)).toBe(202);
    clock.advanceBy(60_000);
    const reversal = await post('manager', `/payments/${id('p2')}/reverse`, { reasonCode: 'RECORDED_IN_ERROR', note: 'Entered against the wrong customer' });
    expect(reversal.status, JSON.stringify(reversal.body)).toBe(202);
    ids.set('a2', resolution.body.approvalRequestId as string);
    expect(await onPayment(id('p2'))).toEqual(await expected(reversal.body.approvalRequestId as string, 'REVERSE_OTHER', ['MANAGER', 'OWNER']));
    expect(await onBreak(id('b2'))).toEqual(await expected(id('a2'), 'RESOLVE', ['MANAGER', 'OWNER']));
  });

  it('says EXPIRED once past the request’s expiry, until someone asks again', async () => {
    // PAY's requests carry no expiry today (A-430); a request given one by its policy in future reads EXPIRED past it.
    await admin().query('UPDATE iam.approval_request SET expires_at = $2, version = version + 1 WHERE id = $1', [id('a2'), new Date(clock.now().getTime() + HOUR)]);
    expect(await onBreak(id('b2'))).toMatchObject({ approvalRequestId: id('a2'), status: 'PENDING' });
    clock.advanceBy(HOUR);
    const lapsed = await expected(id('a2'), 'RESOLVE', ['MANAGER', 'OWNER']);
    expect(lapsed).toMatchObject({ status: 'EXPIRED' });
    expect(await onBreak(id('b2'))).toEqual(lapsed);
    expect(await onBreak(id('b2'), 'owner')).toEqual(lapsed);
  });
});

describe('waitsOn names the roles of someone other than the requester, never a person (CR-067, A-429)', () => {
  it('leaves out a role only the requester holds at the branch, and names nobody who may decide it', async () => {
    const oxb = (await createBranch(database, 'OXB')).branchId;
    for (const [who, name, role] of [
      ['oxbOwner', 'Ama Owusu-Ansah', 'OWNER'],
      ['oxbManager', 'Kojo Antwi', 'MANAGER'],
    ] as const) {
      const user = await createUser(database, { name, grants: [{ role, branchId: oxb }] });
      users.set(who, user);
      sessions.set(who, await enrolAndLogin(api.server, user, () => clock.now()));
    }
    const breakId = randomUUID();
    await admin().query(
      `INSERT INTO pay.reconciliation_break (id, branch_id, kind, provider, reference, amount_pesewas, details, raised_at, created_by, updated_by)
       VALUES ($1, $2, 'PROVIDER_REFERENCE_UNKNOWN', 'PAYSTACK', 'T0000000917', 7500, '{}', $3, $4, $4)`,
      [breakId, oxb, clock.now(), SYSTEM_PRINCIPAL],
    );
    const asked = await post('oxbOwner', `/reconciliation/breaks/${breakId}/resolve`, { note: 'Paystack support says the reference was a test charge' });
    expect(asked.status, JSON.stringify(asked.body)).toBe(202);
    // The asking Owner is the only Owner at the branch, so only the Manager's role can decide it.
    const shown = await onBreak(breakId, 'oxbManager');
    expect(shown).toEqual(await expected(asked.body.approvalRequestId as string, 'RESOLVE', ['MANAGER']));
    expect(JSON.stringify(shown)).not.toContain('Kojo Antwi');
    expect(await onBreak(breakId, 'oxbOwner')).toEqual(shown);
  });
});
