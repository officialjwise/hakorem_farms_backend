// A heavy report during counter sales: the POS write target still holds (ADR-0023, docs/TEST_STRATEGY.md section
// 13.1). The 50 load clerks sell as in counter-sale.k6.js while the smoke supervisor runs the longest sales summary
// the report allows (92 days) and the trial balance, back to back, on the reporting connection.
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { call, CLERKS, counterPause, counterSale, finishTills, holding, prepareTills } from './lib.js';

const reportDuration = new Trend('hk_report_duration', true);

export const options = {
  scenarios: {
    counter: holding(CLERKS, 'counter'),
    reports: holding(2, 'reports'),
  },
  thresholds: {
    'hk_sale_duration': ['p(95)<600'],
    'checks{scenario:counter}': ['rate>0.99'],
    'checks{scenario:reports}': ['rate>0.99'],
  },
  setupTimeout: '180s',
  teardownTimeout: '300s',
};

export const setup = prepareTills;
export const teardown = finishTills;

export function counter(data) {
  counterSale(data);
  sleep(counterPause());
}

const accraDate = (ms) => new Date(ms).toISOString().slice(0, 10); // Africa/Accra is UTC all year (ADR-0067)

export function reports(data) {
  const now = Date.now();
  const to = accraDate(now);
  const from = accraDate(now - 91 * 86_400_000);
  const summary = call(data.supervisor, 'POST', '/reports/SALES_SUMMARY/run', { parameters: { from, to, branchId: data.branchId }, format: 'SCREEN' }, { name: 'sales summary' });
  reportDuration.add(summary.timings.duration, { name: 'sales summary' });
  check(summary, { 'sales summary answered (201)': (r) => r.status === 201 });
  const balance = call(data.supervisor, 'GET', `/finance/trial-balance?from=${to.slice(0, 8)}01&to=${to}`, null, { name: 'trial balance' });
  reportDuration.add(balance.timings.duration, { name: 'trial balance' });
  check(balance, { 'trial balance answered (200)': (r) => r.status === 200 });
  sleep(1);
}
