import { createHmac } from 'node:crypto';
import { createUuidV7Generator, systemClock, toBusinessDate } from '@hakorem/kernel';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Authenticator,
  call,
  eventually,
  expectStatus,
  SMOKE_BRANCH_CODE,
  SMOKE_PRODUCT_SKU,
  SMOKE_TILL_CODE,
  smokeEnv,
  SmokeSession,
  signIn,
  type Json,
} from './smoke-client';

/**
 * Smoke steps 2 to 7 (docs/TEST_STRATEGY.md section 3.5, B13 continued 2): the deployment gate, safe to run against
 * production again and again. It trades only at the test branch (`mdm.branch.is_test`, A-049, ADR-0007), as the two
 * smoke users, and leaves nothing it cannot reverse: the sale is voided through the approval flow (its stock, receipt
 * and payment reversed by new records), the shift closed and signed off, the till's device revoked. Steps run in order
 * and each needs the one before; the whole run stays under 60 seconds (`scripts/test-smoke.ts` holds it to that).
 */
const nextId = createUuidV7Generator(systemClock);
const cashier = new SmokeSession('smoke cashier');
const supervisor = new SmokeSession('smoke supervisor');
let authenticator: Authenticator;

const run = {
  branchId: '',
  registerId: '',
  deviceId: '',
  deviceCredential: '',
  shiftId: '',
  productId: '',
  unitPricePesewas: 0,
  cashMethodId: '',
  shiftOpen: false,
  orderId: '',
  receiptId: '',
};

beforeAll(() => {
  authenticator = new Authenticator(smokeEnv('SMOKE_SUPERVISOR_TOTP_SECRET'));
});

afterAll(async () => {
  // What a failed run left behind is put back, so the next run starts clean: its shift closed and signed off, and its
  // device revoked, so a smoke till never keeps a working credential.
  if (supervisor.csrfToken === '') return;
  if (run.shiftId !== '' && run.shiftOpen) {
    await call('POST', `/shifts/${run.shiftId}/close`, { session: cashier, body: { declared: [{ paymentMethodId: run.cashMethodId, declaredPesewas: 0 }] } });
    await call('POST', `/shifts/${run.shiftId}/approve-close`, { session: supervisor, body: { reason: 'Smoke suite: a failed run tidied' } });
  }
  if (run.deviceId !== '') {
    await call('POST', `/devices/${run.deviceId}/revoke`, { session: supervisor, body: { reason: 'Smoke suite run finished' } });
  }
});

describe.sequential('smoke: a trading day at the test branch', () => {
  it('2. signs in the smoke cashier and the smoke supervisor, the supervisor with a code', async () => {
    await signInBoth();
    expect(cashier.principalId).not.toBe(supervisor.principalId);
  });

  it('3. reads the catalogue', async () => {
    const catalogue = expectStatus(await call('GET', '/shop/catalogue?limit=5'), 200, 'the public catalogue');
    expect(Array.isArray(catalogue.data)).toBe(true);
    const products = expectStatus(await call('GET', `/products?sku=${encodeURIComponent(SMOKE_PRODUCT_SKU)}`, { session: supervisor }), 200, 'the product list');
    const product = (products.data as Json[]).find((p) => p.sku === SMOKE_PRODUCT_SKU);
    expect(product, `the smoke product ${SMOKE_PRODUCT_SKU}`).toBeDefined();
    run.productId = product.id as string;
  });

  it('4. sells one item at the test branch and voids the sale through the approval flow', async () => {
    const branches = expectStatus(await call('GET', '/branches', { session: supervisor }), 200, 'the branches');
    const branch = (branches.data as Json[]).find((b) => b.code === SMOKE_BRANCH_CODE);
    expect(branch?.isTest, `${SMOKE_BRANCH_CODE} is the test branch`).toBe(true);
    run.branchId = branch.id as string;
    const registers = expectStatus(await call('GET', `/registers?branchId=${run.branchId}`, { session: supervisor }), 200, 'the tills');
    run.registerId = (registers.data as Json[]).find((r) => r.code === SMOKE_TILL_CODE)?.id as string;
    expect(run.registerId, `the till ${SMOKE_TILL_CODE}`).toBeDefined();
    const methods = expectStatus(await call('GET', '/payment-methods', { session: supervisor }), 200, 'the payment methods');
    run.cashMethodId = (methods.data as Json[]).find((m) => m.code === 'CASH')?.id as string;

    // The supervisor signed in with a code, which is the step-up these approvals need. A shift an interrupted run left
    // on the smoke till is closed and signed off first.
    await tidyLeftShifts();

    // The supervisor enrols this run's device on the smoke till.
    const enrolled = expectStatus(await call('POST', `/registers/${run.registerId}/devices`, { session: supervisor, body: { deviceLabel: 'Smoke suite' } }), 201, 'the device is enrolled');
    run.deviceId = enrolled.device.id as string;
    run.deviceCredential = enrolled.deviceCredential as string;
    const device = { 'X-Device-Credential': run.deviceCredential };

    // The cashier opens a shift with no float and rings one item at the till's own price.
    run.shiftId = nextId();
    expectStatus(
      await call('POST', '/shifts', { session: cashier, idempotencyKey: run.shiftId, body: { id: run.shiftId, registerId: run.registerId, openingFloatPesewas: 0, openedAt: new Date().toISOString() } }),
      201,
      'the cashier opens a shift',
    );
    run.shiftOpen = true;
    const pack = expectStatus(await call('GET', `/registers/${run.registerId}/offline-pack`, { session: cashier, headers: device }), 200, "the till's pack");
    run.unitPricePesewas = priceOf(pack, run.productId);
    run.orderId = nextId();
    const sale = expectStatus(
      await call('POST', '/pos/sales', {
        session: cashier,
        headers: device,
        idempotencyKey: run.orderId,
        body: {
          id: run.orderId,
          shiftId: run.shiftId,
          lines: [{ productId: run.productId, quantity: '1.000', agreedUnitPricePesewas: run.unitPricePesewas }],
          tenders: [{ paymentMethodId: run.cashMethodId, amountPesewas: run.unitPricePesewas, tenderedPesewas: run.unitPricePesewas }],
          occurredAt: new Date().toISOString(),
        },
      }),
      201,
      'the sale is completed',
    );
    expect(sale.order.status).toBe('COMPLETED');
    expect(sale.order.finalTotalPesewas).toBe(run.unitPricePesewas);
    run.receiptId = sale.order.billingDocument.id as string;

    // The cashier asks for the void; the supervisor, who is neither, approves it.
    const pending = expectStatus(
      await call('POST', `/orders/${run.orderId}/void`, { session: cashier, body: { reasonCode: 'CUSTOMER_CHANGED_MIND', note: 'Smoke suite: the sale it rang' } }),
      202,
      'the void is asked for',
    );
    const approvalId = (pending.approvalRequestId ?? pending.approvalRequest?.id ?? pending.id) as string;
    expectStatus(await call('POST', `/iam/approvals/${approvalId}/approve`, { session: supervisor, body: { reason: 'Smoke suite: void of its own sale' } }), 200, 'the supervisor approves the void');
    const order = expectStatus(await call('GET', `/orders/${run.orderId}`, { session: supervisor }), 200, 'the order');
    expect(order.status).toBe('VOIDED');

    // The shift is closed, counted and signed off; the till's device is revoked.
    const closing = expectStatus(
      await call('POST', `/shifts/${run.shiftId}/close`, { session: cashier, body: { declared: [{ paymentMethodId: run.cashMethodId, declaredPesewas: 0 }] } }),
      200,
      'the cashier closes the shift',
    );
    expect(closing).toBeDefined();
    expectStatus(await call('POST', `/shifts/${run.shiftId}/approve-close`, { session: supervisor, body: { reason: 'Smoke suite shift' } }), 200, 'the supervisor signs the shift off');
    run.shiftOpen = false;
    expectStatus(await call('POST', `/devices/${run.deviceId}/revoke`, { session: supervisor, body: { reason: 'Smoke suite run finished' } }), 200, 'the device is revoked');
    run.deviceId = '';
  });

  it('5. rejects a payment webhook with a bad signature', async () => {
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'SMOKE-NOT-A-PAYMENT', amount: 100 } });
    // A signature made with a key nobody holds: built at run time, never a literal.
    const signature = createHmac('sha512', `smoke-${nextId()}`).update(body).digest('hex');
    const response = await fetch(`${smokeEnv('SMOKE_BASE_URL')}/v1/webhooks/payments/PAYSTACK`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Paystack-Signature': signature },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    expect(response.status).toBe(401);
    const text = await response.text();
    expect(text).not.toContain('SMOKE-NOT-A-PAYMENT');
  });

  it("6. generates a document: the sale's receipt is rendered and archived", async () => {
    const archived = await eventually('the receipt in the archive', 20, async () => {
      const answer = expectStatus(await call('GET', `/documents?businessDocumentId=${run.receiptId}`, { session: supervisor }), 200, 'the archive');
      return (answer.data as Json[])[0] as Json | undefined;
    });
    expect(archived.businessDocumentId ?? archived.businessDocument?.id).toBe(run.receiptId);
  });

  it('7. reads the trial balance, which balances', async () => {
    const today = toBusinessDate(systemClock.now());
    const balance = expectStatus(await call('GET', `/finance/trial-balance?from=${today.slice(0, 8)}01&to=${today}`, { session: supervisor }), 200, 'the trial balance');
    expect(balance.balanced).toBe(true);
    expect(balance.totalDebitPesewas).toBe(balance.totalCreditPesewas);
  });
});

/** A shift on the smoke till that an interrupted run left OPEN or CLOSING: counted as nothing, and signed off. */
async function tidyLeftShifts(): Promise<void> {
  for (const status of ['OPEN', 'CLOSING']) {
    const left = expectStatus(await call('GET', `/shifts?registerId=${run.registerId}&status=${status}`, { session: supervisor }), 200, `the smoke till's ${status} shifts`);
    for (const shift of left.data as Json[]) {
      if (status === 'OPEN') {
        expectStatus(
          await call('POST', `/shifts/${shift.id}/close`, { session: cashier, body: { declared: [{ paymentMethodId: run.cashMethodId, declaredPesewas: 0 }] } }),
          200,
          'a shift a run left open is closed',
        );
      }
      expectStatus(await call('POST', `/shifts/${shift.id}/approve-close`, { session: supervisor, body: { reason: 'Smoke suite: a shift an interrupted run left' } }), 200, 'a left shift is signed off');
    }
  }
}

async function signInBoth(): Promise<void> {
  await signIn(cashier, smokeEnv('SMOKE_CASHIER_EMAIL'), smokeEnv('SMOKE_CASHIER_PASSWORD'));
  await signIn(supervisor, smokeEnv('SMOKE_SUPERVISOR_EMAIL'), smokeEnv('SMOKE_SUPERVISOR_PASSWORD'), authenticator);
}

/** The till's own list price for the product, from its offline pack (what the counter shows the cashier). */
function priceOf(pack: Json, productId: string): number {
  const entry = (pack.products as Json[]).find((p) => p.product?.id === productId);
  if (entry?.priceBand?.listPricePesewas === undefined) throw new Error(`the smoke product ${SMOKE_PRODUCT_SKU} has no price in the till's pack`);
  return entry.priceBand.listPricePesewas as number;
}
