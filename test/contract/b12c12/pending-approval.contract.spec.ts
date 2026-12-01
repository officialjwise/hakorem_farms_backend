import { randomUUID } from 'node:crypto';
import { ManualClock } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '../../../src/platform/context/request-context';
import { runSeedUnits } from '../../../src/seed/run-seed';
import { seedUnits } from '../../../src/seed/seed-units';
import { contractSchema } from '../../support/contract-schemas';
import { consoleGet, consolePatch, consolePost, createUser, enrolAndLogin, login, relaxRateLimits, SYSTEM_PRINCIPAL, testStartTime, type TestSession } from '../../support/iam';
import { issueInvoice } from '../../support/pay';
import { startTestApp, type TestApp } from '../../support/test-app';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';

/** `Payment` and `ReconciliationBreak` answer `pendingApproval` in the contract's `PendingApproval` shape, null and waiting (CR-067, 2.59.0). */
let database: TestDatabase;
let api: TestApp;
let clock: ManualClock;
let manager: TestSession;
let accountant: TestSession;
let cashier: TestSession;
let paymentId: string;
let breakId: string;

function expectShape(schema: string, body: unknown): void {
  const validate = contractSchema(schema);
  expect(validate(body), `${schema}: ${JSON.stringify(validate.errors)}`).toBe(true);
}

beforeAll(async () => {
  database = await createTestDatabase();
  clock = new ManualClock(testStartTime());
  await relaxRateLimits(database);
  api = await startTestApp(database, { clock, environment: { AUTH_ACCESS_TTL_SECONDS: '43200' } });
  await runSeedUnits(database.pool('app'), api.app, seedUnits({ SEED_STAFF_PASSWORD: `Seed-${randomUUID()}` }));
  const admin = database.pool('admin');
  const one = async (sql: string, value: string) => (await admin.query<{ id: string }>(sql, [value])).rows[0]!.id;
  const branchId = await one('SELECT id FROM mdm.branch WHERE code = $1', 'DDW');
  const tema = await one('SELECT id FROM mdm.customer WHERE name = $1', 'Tema Cold Store Ltd (SEED)');
  const goat = await one('SELECT id FROM mdm.product WHERE sku = $1', 'LIV-0004');
  const gcb = await one('SELECT id FROM fin.bank_account WHERE name = $1', 'GCB current account (SEED)');
  const chequeMethod = await one('SELECT id FROM mdm.payment_method WHERE code = $1', 'CHEQUE');
  const owner = await enrolAndLogin(api.server, await createUser(database, { name: 'Kwabena Owusu', grants: [{ role: 'OWNER', branchId }] }), () => clock.now());
  manager = await enrolAndLogin(api.server, await createUser(database, { name: 'Akosua Boateng', grants: [{ role: 'MANAGER', branchId }] }), () => clock.now());
  const accountantUser = await createUser(database, { name: 'Yaw Agyeman', grants: [{ role: 'ACCOUNTANT', branchId }] });
  accountant = await enrolAndLogin(api.server, accountantUser, () => clock.now());
  cashier = await login(api.server, await createUser(database, { name: 'Adwoa Darko', grants: [{ role: 'CASHIER', branchId }] }));
  const { rows } = await admin.query<{ version: number }>("SELECT version FROM mdm.payment_method WHERE code = 'CHEQUE'");
  expect((await consolePatch(api.server, owner, `/v1/payment-methods/${chequeMethod}`).send({ version: rows[0]!.version, isEnabled: true })).status).toBe(200);
  const actor: Actor = { principalId: accountantUser.principalId, kind: 'USER', displayName: 'Yaw Agyeman', realm: 'STAFF', sessionId: null, steppedUpAt: null };
  const invoice = await issueInvoice(api, actor, clock, { branchId, customerId: tema, productId: goat }, 60_000n);
  paymentId = randomUUID();
  const recorded = await consolePost(api.server, accountant, '/v1/payments').send({
    id: paymentId,
    paymentMethodId: chequeMethod,
    amountPesewas: 60_000,
    customerId: tema,
    bankAccountId: gcb,
    externalReference: 'CHQ-404112',
    receivedAt: clock.now().toISOString(),
    allocations: [{ billingDocumentId: invoice.id, amountPesewas: 60_000 }],
  });
  expect(recorded.status, JSON.stringify(recorded.body)).toBe(201);
  breakId = randomUUID();
  await admin.query(
    `INSERT INTO pay.reconciliation_break (id, branch_id, kind, payment_id, amount_pesewas, details, raised_at, created_by, updated_by)
     VALUES ($1, $2, 'UNMATCHED_PAYMENT', $3, 60000, '{}', $4, $5, $5)`,
    [breakId, branchId, paymentId, clock.now(), SYSTEM_PRINCIPAL],
  );
});

afterAll(async () => {
  await api?.close();
  await database?.drop();
});

describe('a payment’s waiting approval in the contract’s shapes (CR-067)', () => {
  it('answers null while nothing waits', async () => {
    const payment = await consoleGet(api.server, cashier, `/v1/payments/${paymentId}`);
    expect(payment.body.pendingApproval).toBeNull();
    expectShape('Payment', payment.body);
    const check = await consoleGet(api.server, accountant, `/v1/reconciliation/breaks/${breakId}`);
    expect(check.body.pendingApproval).toBeNull();
    expectShape('ReconciliationBreak', check.body);
  });

  it('answers a waiting reversal on the payment, its page and its check, and a waiting resolution, as PendingApproval', async () => {
    const reversal = await consolePost(api.server, manager, `/v1/payments/${paymentId}/reverse`).send({ reasonCode: 'CHEQUE_DISHONOURED', note: 'Returned unpaid by the bank' });
    expect(reversal.status, JSON.stringify(reversal.body)).toBe(202);
    const payment = await consoleGet(api.server, cashier, `/v1/payments/${paymentId}`);
    expect(payment.body.pendingApproval).toMatchObject({ kind: 'PAYMENT_REVERSAL', action: 'REVERSE_OTHER' });
    expectShape('Payment', payment.body);
    expectShape('PendingApproval', payment.body.pendingApproval);
    expectShape('PaymentPage', (await consoleGet(api.server, cashier, '/v1/payments')).body);
    const check = await consoleGet(api.server, accountant, `/v1/reconciliation/breaks/${breakId}`);
    expectShape('ReconciliationBreak', check.body);
    const resolution = await consolePost(api.server, accountant, `/v1/reconciliation/breaks/${breakId}/resolve`).send({ note: 'The cheque is the payment' });
    expect(resolution.status, JSON.stringify(resolution.body)).toBe(202);
    const resolving = await consoleGet(api.server, accountant, `/v1/reconciliation/breaks/${breakId}`);
    expect(resolving.body.pendingApproval).toMatchObject({ kind: 'RECONCILIATION_BREAK', action: 'RESOLVE' });
    expectShape('ReconciliationBreak', resolving.body);
    expectShape('ReconciliationBreakPage', (await consoleGet(api.server, accountant, '/v1/reconciliation/breaks')).body);
  });
});
