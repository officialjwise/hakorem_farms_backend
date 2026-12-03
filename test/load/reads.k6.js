// API read latency: p95 under 300 ms at 50 concurrent users (docs/TEST_STRATEGY.md section 13.1). Each VU is one load
// clerk at the test branch reading what a back-office screen reads: the catalogue, stock on hand, the order list.
import { sleep } from 'k6';
import { backOfficeReads, call, clerkEmail, CLERKS, expectStatus, holding, signIn } from './lib.js';

export const options = {
  scenarios: { reads: holding(CLERKS, 'default') },
  thresholds: {
    'hk_read_duration': ['p(95)<300'],
    'checks': ['rate>0.99'],
  },
  setupTimeout: '180s',
};

export function setup() {
  const clerk = signIn(clerkEmail(1), __ENV.LOAD_PASSWORD);
  const branch = expectStatus(call(clerk, 'GET', '/branches'), 200, 'the branches').data.find((b) => b.code === 'TST');
  return { branchId: branch.id };
}

const me = { session: null };

export default function (data) {
  if (me.session === null) {
    me.session = signIn(clerkEmail(((__VU - 1) % CLERKS) + 1), __ENV.LOAD_PASSWORD);
  }
  backOfficeReads(me.session, data.branchId);
  sleep(0.5 + Math.random());
}
