import { randomBytes, randomUUID } from 'node:crypto';
import { InMemorySpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base';
import type { NodeSDK } from '@opentelemetry/sdk-node';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { issueLinkToken } from '../../../src/platform/crypto/link-tokens';
import { startTracing } from '../../../src/platform/tracing/tracing';
import { createTestDatabase, type TestDatabase } from '../../support/test-database';
import type { TestApp } from '../../support/test-app';

/**
 * Abuse case 75 (A-404): a customer's link token, carried in a request's path, never reaches a log line or a trace.
 * Each route that takes a token in its path is driven for real, with a token of its own form that it then refuses or
 * does not know, and with a path no route matches; afterwards no log line and no span attribute holds any token.
 * Tracing starts before the application is loaded, exactly as the entry point does it.
 */
const exporter = new InMemorySpanExporter();
let sdk: NodeSDK;
let database: TestDatabase;
let api: TestApp;
let origin: string;

const tokens = {
  tracking: issueLinkToken('trk_').token,
  receipt: randomBytes(24).toString('base64url'),
  receiptMessage: issueLinkToken('rcp_').token,
  quote: issueLinkToken('quo_').token,
  document: issueLinkToken('doc_').token,
  mistyped: `trk_${randomBytes(9).toString('base64url')}`,
  // Refused for their form: a wrong length, a wrong prefix, a character outside base64url.
  refusedReceipt: `${randomBytes(12).toString('base64url')}.${randomBytes(6).toString('hex')}`,
  refusedQuote: `quo_${randomBytes(40).toString('base64url')}`,
  refusedDocument: `trk_${randomBytes(32).toString('base64url')}`,
  refusedDecision: `quo_${randomBytes(8).toString('base64url')}`,
};

beforeAll(async () => {
  sdk = startTracing({ serviceName: 'hakorem-api-test', serviceVersion: '0.1.0', samplingRatio: 1, spanProcessors: [new SimpleSpanProcessor(exporter)] });
  // Loaded only now, as the entry point loads the application after tracing has started.
  const { startTestApp, TEST_ORIGIN } = await import('../../support/test-app.js');
  const { relaxRateLimits } = await import('../../support/iam.js');
  origin = TEST_ORIGIN;
  database = await createTestDatabase();
  await relaxRateLimits(database);
  api = await startTestApp(database);
});

afterAll(async () => {
  await api.close();
  await database.drop();
  await sdk.shutdown();
});

const get = (path: string) => request(api.server).get(path).set('Origin', origin);
const post = (path: string) => request(api.server).post(path).set('Origin', origin).set('Idempotency-Key', randomUUID()).send({});
const completed = () => api.logLines().filter((line) => line['msg'] === 'request completed');

describe('a link token in a path is never logged or traced (abuse case 75)', () => {
  it('names each token route by its template, whatever the token, and answers as before', async () => {
    const driven = [
      { answer: await get(`/v1/shop/orders/track/${tokens.tracking}`), template: '/v1/shop/orders/track/:token' },
      { answer: await get(`/v1/shop/orders/track/${tokens.mistyped}`), template: '/v1/shop/orders/track/:token' },
      { answer: await get(`/v1/shop/receipts/${tokens.receipt}`), template: '/v1/shop/receipts/:token' },
      { answer: await get(`/v1/shop/receipts/${tokens.receiptMessage}`), template: '/v1/shop/receipts/:token' },
      { answer: await get(`/v1/shop/quotes/${tokens.quote}`), template: '/v1/shop/quotes/:token' },
      { answer: await post(`/v1/shop/quotes/${tokens.quote}/accept`), template: '/v1/shop/quotes/:token/accept' },
      { answer: await post(`/v1/shop/quotes/${tokens.quote}/decline`), template: '/v1/shop/quotes/:token/decline' },
      { answer: await get(`/v1/shop/documents/${tokens.document}`), template: '/v1/shop/documents/:token' },
      { answer: await get(`/v1/shop/receipts/${tokens.refusedReceipt}`), template: '/v1/shop/receipts/:token' },
      { answer: await get(`/v1/shop/quotes/${tokens.refusedQuote}`), template: '/v1/shop/quotes/:token' },
      { answer: await post(`/v1/shop/quotes/${tokens.refusedDecision}/accept`), template: '/v1/shop/quotes/:token/accept' },
      { answer: await post(`/v1/shop/quotes/${tokens.refusedDecision}/decline`), template: '/v1/shop/quotes/:token/decline' },
      { answer: await get(`/v1/shop/documents/${tokens.refusedDocument}`), template: '/v1/shop/documents/:token' },
    ];
    for (const { answer, template } of driven) {
      // An unknown or refused token is still refused: nothing but the log changed.
      expect([400, 404, 422], `${template} answered ${answer.status}`).toContain(answer.status);
      expect(answer.body.error?.correlationId).toBe(answer.headers['x-correlation-id']);
      const line = completed().find((entry) => entry['correlationId'] === answer.headers['x-correlation-id']);
      expect(line?.['path'], template).toBe(template);
    }
  });

  it('redacts every segment of a path no route matched that could be a token, keeping short words', async () => {
    const unmatched = await get(`/v1/shop/orders/track/${tokens.tracking}/extra`);
    expect(unmatched.status).toBe(404);
    const line = completed().find((entry) => entry['correlationId'] === unmatched.headers['x-correlation-id']);
    expect(line?.['path']).toBe('/v1/shop/orders/track/:redacted/extra');
    const bare = await get(`/v1/${tokens.receipt}`);
    expect(completed().find((entry) => entry['correlationId'] === bare.headers['x-correlation-id'])?.['path']).toBe('/v1/:redacted');
    const word = await get('/v1/no-such-route');
    expect(completed().find((entry) => entry['correlationId'] === word.headers['x-correlation-id'])?.['path']).toBe('/v1/no-such-route');
  });

  it('leaves no token in any log line, error log or span attribute', () => {
    const logs = JSON.stringify(api.logLines());
    // A refused or unknown token is answered, never logged as an error.
    expect(api.logLines().filter((line) => line['level'] === 'error' || line['level'] === 'fatal')).toEqual([]);
    const spans = JSON.stringify(exporter.getFinishedSpans().map((span) => ({ name: span.name, attributes: span.attributes, events: span.events })));
    expect(exporter.getFinishedSpans().length).toBeGreaterThan(0);
    for (const [name, token] of Object.entries(tokens)) {
      expect(logs.includes(token), `a log line holds the ${name} token`).toBe(false);
      expect(spans.includes(token), `a span holds the ${name} token`).toBe(false);
    }
  });
});
