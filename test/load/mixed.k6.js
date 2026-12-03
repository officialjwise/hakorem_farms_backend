// Concurrency: 50 back-office users and 500 storefront sessions without degradation (docs/TEST_STRATEGY.md section
// 13.1). The back office is the 50 load clerks, each alternating counter sales on its till with back-office reads;
// the storefront is 500 anonymous sessions browsing the catalogue and opening a product. "Without degradation" is
// held to the single-load targets: sales p95 under 600 ms, reads under 300 ms, and no more than 1 % of checks failed.
import { sleep } from 'k6';
import { backOfficeReads, call, clerkEmail, CLERKS, counterPause, counterSale, finishTills, holding, prepareTills, readDuration, signIn } from './lib.js';
import { check } from 'k6';

export const options = {
  scenarios: {
    backOffice: holding(CLERKS, 'backOffice'),
    storefront: holding(Number(__ENV.STOREFRONT_SESSIONS || 500), 'storefront'),
  },
  thresholds: {
    'hk_sale_duration': ['p(95)<600'],
    'hk_read_duration': ['p(95)<300'],
    'checks': ['rate>0.99'],
  },
  setupTimeout: '180s',
  teardownTimeout: '300s',
};

export const setup = prepareTills;
export const teardown = finishTills;

const me = { reader: null, turn: 0 };

export function backOffice(data) {
  me.turn += 1;
  if (me.turn % 2 === 1) {
    counterSale(data);
  } else {
    if (me.reader === null) me.reader = signIn(clerkEmail(((__VU - 1) % CLERKS) + 1), __ENV.LOAD_PASSWORD);
    backOfficeReads(me.reader, data.branchId);
  }
  sleep(counterPause());
}

export function storefront() {
  const listing = call(null, 'GET', '/shop/catalogue?limit=20', null, { name: 'shop catalogue' });
  readDuration.add(listing.timings.duration, { name: 'shop catalogue' });
  check(listing, { 'shop catalogue answered (200)': (r) => r.status === 200 });
  if (listing.status === 200) {
    const items = listing.json().data || [];
    const item = items[Math.floor(Math.random() * items.length)];
    if (item && item.slug) {
      const detail = call(null, 'GET', `/shop/products/${item.slug}`, null, { name: 'shop product' });
      readDuration.add(detail.timings.duration, { name: 'shop product' });
      check(detail, { 'shop product answered (200)': (r) => r.status === 200 });
    }
  }
  sleep(2 + Math.random() * 3);
}
