// Shared by the k6 scripts in this folder (docs/TEST_STRATEGY.md section 13.1, B13 continued 2). Run them through
// `pnpm load:run -- <scenario>` (scripts/load/run-local.ts), which supplies every value below from the environment and
// never from a file in the repository. Everything happens at the test branch TST, as the load clerks that
// `pnpm load:prepare` creates; the smoke supervisor enrols the run's devices, signs the shifts off and revokes the
// devices at the end, so a run leaves no working credential behind.
import http from 'k6/http';
import { check, fail } from 'k6';
import { Counter, Trend } from 'k6/metrics';

export const BASE = `${__ENV.BASE_URL}/v1`;
export const ORIGIN = __ENV.ORIGIN;
export const CLERKS = Number(__ENV.LOAD_CLERKS || 50);
export const DURATION = __ENV.DURATION || '60s';
/** Users arrive over 30 seconds, as a morning's tills open, then hold for DURATION (A-459). */
export const RAMP = __ENV.RAMP || '30s';
export function holding(vus, exec) {
  return { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: RAMP, target: vus }, { duration: DURATION, target: vus }], gracefulRampDown: '10s', exec };
}
/**
 * Seconds between one counter user's sales: 5 to 15, a sale every 10 seconds on average (A-459). A real sale is
 * weighed, counted and paid; `PACE_SECONDS=0.5` drives the till as fast as it answers, to find a branch's ceiling.
 */
const PACE = Number(__ENV.PACE_SECONDS || 10);
export function counterPause() {
  return PACE * (0.5 + Math.random());
}
const BRANCH_CODE = 'TST';
const SKUS = ['PRD-0001', 'PRD-0002', 'PRD-0003', 'PRD-0004', 'PRD-0005', 'PRD-0006'];

export const saleDuration = new Trend('hk_sale_duration', true);
export const readDuration = new Trend('hk_read_duration', true);
export const salesCompleted = new Counter('hk_sales_completed');
export const salesRefused = new Counter('hk_sales_refused');

export const clerkEmail = (n) => `load.clerk.${String(n).padStart(2, '0')}@seed.hakoremfarms.invalid`;
const tillCode = (n) => `L${String(n).padStart(2, '0')}`;

/** A UUIDv7, as the counter makes its own ids (ADR-0013). */
export function uuidv7() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let ms = Date.now();
  for (let i = 5; i >= 0; i -= 1) {
    bytes[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** A signed-in person: cookies and CSRF token held by hand, so a session made in setup can travel to the VUs. */
export function newSession() {
  return { cookies: {}, csrf: '' };
}

export function call(session, method, path, body, extra) {
  const options = extra || {};
  const headers = Object.assign({ Origin: ORIGIN }, options.headers || {});
  if (session) headers.Cookie = Object.keys(session.cookies).map((name) => `${name}=${session.cookies[name]}`).join('; ');
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
    headers['Idempotency-Key'] = options.key || uuidv7();
    if (session) headers['X-CSRF-Token'] = session.csrf;
  }
  const params = { headers, jar: new http.CookieJar(), tags: { name: options.name || path.split('?')[0] }, timeout: '30s' };
  const response = method === 'POST' ? http.post(`${BASE}${path}`, JSON.stringify(body || {}), params) : http.get(`${BASE}${path}`, params);
  if (session) {
    for (const name of Object.keys(response.cookies)) {
      const value = response.cookies[name][0] ? response.cookies[name][0].value : '';
      if (value === '') delete session.cookies[name];
      else session.cookies[name] = value;
    }
  }
  return response;
}

export function expectStatus(response, status, what) {
  if (response.status !== status) fail(`${what}: expected ${status}, got ${response.status} ${String(response.body).slice(0, 300)}`);
  return response.json();
}

export function signIn(email, password, totpCode) {
  const session = newSession();
  let body = expectStatus(call(session, 'POST', '/auth/staff/login', { identifier: email, password, deviceLabel: 'Load run' }, { name: 'login' }), 200, `${email} signs in`);
  if (body.status === 'TOTP_REQUIRED') {
    if (!totpCode) fail(`${email} was asked for a code and the run has none`);
    body = expectStatus(call(session, 'POST', '/auth/totp/verify', { challengeToken: body.challengeToken, code: totpCode }, { name: 'totp' }), 200, `${email} enters a code`);
  }
  if (body.status !== 'AUTHENTICATED') fail(`${email} is not signed in: ${body.status}`);
  session.csrf = body.session.csrfToken;
  return session;
}

export function signInSupervisor() {
  return signIn(__ENV.SUPERVISOR_EMAIL, __ENV.SUPERVISOR_PASSWORD, __ENV.SUPERVISOR_TOTP);
}

const page = (response, what) => expectStatus(response, 200, what).data;

/**
 * Setup for the counter: the supervisor enrols one device on each load till, after signing off any shift an
 * interrupted run left there; the till's pack gives the prices. Returns what the VUs need.
 */
export function prepareTills() {
  const supervisor = signInSupervisor();
  const branch = page(call(supervisor, 'GET', '/branches'), 'the branches').find((b) => b.code === BRANCH_CODE);
  if (!branch || branch.isTest !== true) fail('TST is not the test branch');
  const registers = page(call(supervisor, 'GET', `/registers?branchId=${branch.id}&limit=100`), 'the tills');
  const cash = page(call(supervisor, 'GET', '/payment-methods'), 'the payment methods').find((m) => m.code === 'CASH');
  const tills = [];
  for (let n = 1; n <= CLERKS; n += 1) {
    const register = registers.find((r) => r.code === tillCode(n));
    if (!register) fail(`the till ${tillCode(n)}: run pnpm load:prepare`);
    tidyTill(supervisor, register.id, n, cash.id);
    const enrolled = expectStatus(call(supervisor, 'POST', `/registers/${register.id}/devices`, { deviceLabel: 'Load run' }, { name: 'enrol' }), 201, `a device on ${register.code}`);
    // The till's clerk signs in and opens the shift before the run, as a morning's shifts open before trade.
    const clerk = signIn(clerkEmail(n), __ENV.LOAD_PASSWORD);
    const shiftId = uuidv7();
    const opening = { id: shiftId, registerId: register.id, openingFloatPesewas: 0, openedAt: new Date().toISOString() };
    expectStatus(call(clerk, 'POST', '/shifts', opening, { key: shiftId, headers: { 'X-Device-Credential': enrolled.deviceCredential }, name: 'open shift' }), 201, `the shift on ${register.code}`);
    tills.push({ n, registerId: register.id, deviceId: enrolled.device.id, credential: enrolled.deviceCredential, clerk, shiftId });
  }
  const pack = expectStatus(call(supervisor, 'GET', `/registers/${tills[0].registerId}/offline-pack`, null, { headers: { 'X-Device-Credential': tills[0].credential }, name: 'pack' }), 200, 'the pack');
  const products = [];
  for (const entry of pack.products) {
    if (entry.product && SKUS.indexOf(entry.product.sku) >= 0 && entry.priceBand && entry.priceBand.listPricePesewas !== undefined) {
      products.push({ id: entry.product.id, price: entry.priceBand.listPricePesewas });
    }
  }
  if (products.length === 0) fail('no priced produce in the pack');
  return { supervisor, branchId: branch.id, cashMethodId: cash.id, tills, products };
}

/** A till's open shift closed by its clerk and signed off by the supervisor; its devices revoked. */
function tidyTill(supervisor, registerId, n, cashMethodId, clerkSession) {
  for (const status of ['OPEN', 'CLOSING']) {
    for (const shift of page(call(supervisor, 'GET', `/shifts?registerId=${registerId}&status=${status}`), 'the shifts')) {
      if (status === 'OPEN') {
        const clerk = clerkSession || signIn(clerkEmail(n), __ENV.LOAD_PASSWORD);
        expectStatus(call(clerk, 'POST', `/shifts/${shift.id}/close`, { declared: [{ paymentMethodId: cashMethodId, declaredPesewas: 0 }] }), 200, 'a left shift is closed');
      }
      expectStatus(call(supervisor, 'POST', `/shifts/${shift.id}/approve-close`, { reason: 'Load run: shift signed off' }), 200, 'a left shift is signed off');
    }
  }
  for (const device of page(call(supervisor, 'GET', `/registers/${registerId}/devices`), 'the devices')) {
    if (!device.revokedAt) call(supervisor, 'POST', `/devices/${device.id}/revoke`, { reason: 'Load run: an earlier run left it' });
  }
}

/** Teardown: every shift the run opened is closed and signed off, every device revoked. */
export function finishTills(data) {
  for (const till of data.tills) tidyTill(data.supervisor, till.registerId, till.n, data.cashMethodId, till.clerk);
}

/**
 * One counter sale on this VU's till, by the till's clerk: one to three units of produce, paid in cash. k6 numbers VUs
 * across all scenarios, so two VUs can share a till in a mixed run; a till takes concurrent sales on one shift.
 */
export function counterSale(data) {
  const till = data.tills[(__VU - 1) % data.tills.length];
  const device = { 'X-Device-Credential': till.credential };
  const product = data.products[Math.floor(Math.random() * data.products.length)];
  const quantity = 1 + Math.floor(Math.random() * 3);
  const total = product.price * quantity;
  const id = uuidv7();
  const response = call(
    till.clerk,
    'POST',
    '/pos/sales',
    {
      id,
      shiftId: till.shiftId,
      lines: [{ productId: product.id, quantity: `${quantity}.000`, agreedUnitPricePesewas: product.price }],
      tenders: [{ paymentMethodId: data.cashMethodId, amountPesewas: total, tenderedPesewas: total }],
      occurredAt: new Date().toISOString(),
    },
    { key: id, headers: device, name: 'sale' },
  );
  saleDuration.add(response.timings.duration);
  const ok = check(response, { 'sale completed (201)': (r) => r.status === 201 });
  if (ok) salesCompleted.add(1);
  else salesRefused.add(1, { status: String(response.status) });
}

/** The reads a back-office screen makes: the catalogue, stock on hand at the shop floor, the order list. */
export function backOfficeReads(session, branchId) {
  for (const [path, name] of [
    ['/shop/catalogue?limit=20', 'catalogue'],
    [`/stock/on-hand?branchId=${branchId}&limit=50`, 'stock on hand'],
    ['/orders?channel=POS&limit=25', 'orders'],
  ]) {
    const response = call(session, 'GET', path, null, { name });
    readDuration.add(response.timings.duration, { name });
    check(response, { [`${name} answered (200)`]: (r) => r.status === 200 });
  }
}
