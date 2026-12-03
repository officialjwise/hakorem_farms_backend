// API write latency: p95 under 600 ms at 50 concurrent users (docs/TEST_STRATEGY.md section 13.1). Each VU is one load
// clerk on its own till at the test branch completing cash sales of produce: stock issued, receipt numbered, payment
// recorded and the journal posted, in one serializable transaction (ADR-0005). The serialization retries the server
// made are counted from its log by the runner (scripts/load/run-local.ts) and recorded in docs/OPERATIONS.md.
import { sleep } from 'k6';
import { CLERKS, counterPause, counterSale, finishTills, holding, prepareTills } from './lib.js';

export const options = {
  scenarios: { counter: holding(CLERKS, 'default') },
  thresholds: {
    'hk_sale_duration': ['p(95)<600'],
    'checks': ['rate>0.99'],
  },
  setupTimeout: '180s',
  teardownTimeout: '300s',
};

export const setup = prepareTills;
export const teardown = finishTills;

export default function (data) {
  counterSale(data);
  sleep(counterPause());
}
