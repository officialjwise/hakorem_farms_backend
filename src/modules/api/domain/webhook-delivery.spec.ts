import { createHmac, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { afterAttempt, canRedeliver, MAX_ATTEMPTS, retryDelayMs, RETRY_DELAYS_MS, signatureHeader, unixSeconds, verifySignature } from './webhook-delivery';
import { catalogueEntry, EVENT_CATALOGUE, receiverPayload, unknownEventTypes } from './event-catalogue';

const MINUTE = 60_000;
const at = new Date('2026-12-01T10:00:00Z');
// Built at run time: no secret-shaped literal in the repository (SEC-034).
const secret = `whsec_${randomBytes(32).toString('base64url')}`;

describe('a webhook is signed over its time and raw body (FR-API-008)', () => {
  it('signs t.<body> with HMAC-SHA-256 under the endpoint secret, and a receiver verifies it', () => {
    const body = '{"id":"e1","type":"ord.OrderPlaced"}';
    const header = signatureHeader(secret, 1_796_119_200, body);
    expect(header).toBe(`t=1796119200,v1=${createHmac('sha256', secret).update(`1796119200.${body}`).digest('hex')}`);
    expect(verifySignature(secret, header, body, 1_796_119_200 + 299)).toBe('VALID');
  });

  it('is invalidated by one altered byte, another secret, a stale time or a malformed header', () => {
    const body = '{"amountPesewas":12500}';
    const header = signatureHeader(secret, 1_796_119_200, body);
    expect(verifySignature(secret, header, '{"amountPesewas":12501}', 1_796_119_200)).toBe('BAD_SIGNATURE');
    expect(verifySignature(`${secret}x`, header, body, 1_796_119_200)).toBe('BAD_SIGNATURE');
    expect(verifySignature(secret, header, body, 1_796_119_200 + 301)).toBe('STALE');
    expect(verifySignature(secret, header, body, 1_796_119_200 - 301)).toBe('STALE');
    expect(verifySignature(secret, 'sha256=abc', body, 1_796_119_200)).toBe('MALFORMED');
    expect(unixSeconds(at)).toBe(1_796_119_200);
  });
});

describe('a failed delivery is retried with backoff, then dead-lettered (FR-API-009, SA-10)', () => {
  it('waits 1, 5, 30, 120 then 360 minutes, the cap, with equal jitter of a quarter', () => {
    expect(RETRY_DELAYS_MS).toEqual([1, 5, 30, 120, 360, 360, 360].map((m) => m * MINUTE));
    expect(retryDelayMs(1, 0)).toBe(45_000);
    expect(retryDelayMs(1, 0.999_999)).toBe(60_000);
    expect(retryDelayMs(4, 0.5)).toBe(105 * MINUTE);
    expect(retryDelayMs(7, 0)).toBe(270 * MINUTE);
    expect(retryDelayMs(12, 0)).toBe(270 * MINUTE);
    expect(retryDelayMs(0, 0)).toBe(45_000);
  });

  it('delivers on any 2xx, and fails on anything else until the eighth attempt, which is DEAD', () => {
    expect(afterAttempt(0, { kind: 'ANSWERED', status: 204 }, at, 0)).toEqual({ status: 'DELIVERED', attempts: 1, nextAttemptAt: null, lastResponseStatus: 204, lastError: null, deliveredAt: at });
    expect(afterAttempt(0, { kind: 'ANSWERED', status: 500 }, at, 0)).toEqual({ status: 'FAILED', attempts: 1, nextAttemptAt: new Date(at.getTime() + 45_000), lastResponseStatus: 500, lastError: 'The endpoint answered 500', deliveredAt: null });
    expect(afterAttempt(2, { kind: 'ANSWERED', status: 301 }, at, 0).status).toBe('FAILED');
    expect(afterAttempt(2, { kind: 'ANSWERED', status: 199 }, at, 0).status).toBe('FAILED');
    expect(afterAttempt(3, { kind: 'NO_ANSWER', error: 'connect ECONNREFUSED' }, at, 0)).toMatchObject({ status: 'FAILED', attempts: 4, lastResponseStatus: null, lastError: 'connect ECONNREFUSED' });
    expect(afterAttempt(MAX_ATTEMPTS - 1, { kind: 'ANSWERED', status: 503 }, at, 0)).toMatchObject({ status: 'DEAD', attempts: MAX_ATTEMPTS, nextAttemptAt: null });
    expect(afterAttempt(MAX_ATTEMPTS, { kind: 'REFUSED', problem: 'PRIVATE' }, at, 0)).toMatchObject({ status: 'DEAD', attempts: MAX_ATTEMPTS + 1, lastError: 'Refused before sending: PRIVATE' });
  });

  it('redelivers only a dead delivery', () => {
    expect(canRedeliver('DEAD')).toBe(true);
    for (const status of ['PENDING', 'FAILED', 'DELIVERED'] as const) expect(canRedeliver(status)).toBe(false);
  });
});

describe('a receiver is sent only what the integration may read (A-438)', () => {
  it('names a permission for every subscribable event and knows no other', () => {
    expect(EVENT_CATALOGUE.map((e) => e.type)).toEqual(['ord.OrderPlaced', 'ord.OrderCompleted', 'ord.OrderDispatched', 'pay.PaymentCleared', 'mdm.ProductChanged']);
    expect(catalogueEntry('pay.PaymentCleared')?.permission).toBe('pay.payment.read');
    expect(catalogueEntry('cap.DistributionPosted')).toBeUndefined();
    expect(unknownEventTypes(['ord.OrderPlaced', 'aud.Anything', 'aud.Anything', 'iam.UserCreated'])).toEqual(['aud.Anything', 'iam.UserCreated']);
  });

  it('keeps the catalogue fields only: never the contact phone, a cost, or a field the catalogue does not name', () => {
    const dispatched = receiverPayload(catalogueEntry('ord.OrderDispatched')!, { orderId: 'o1', orderNo: 'SO-1', branchId: 'b1', contactPhone: '+233200000001', finalTotalPesewas: 125_000, lines: [{ name: 'Goat' }] });
    expect(dispatched).toEqual({ orderId: 'o1', orderNo: 'SO-1', branchId: 'b1', finalTotalPesewas: 125_000 });
    const completed = receiverPayload(catalogueEntry('ord.OrderCompleted')!, { orderId: 'o2', lines: [{ lineNo: 1, productId: 'p1', qty: '2.000', finalLineTotalPesewas: 90_000, unitCostPesewas: 30_000 }, null] });
    expect(completed).toEqual({ orderId: 'o2', lines: [{ lineNo: 1, productId: 'p1', qty: '2.000', finalLineTotalPesewas: 90_000 }, {}] });
  });
});
