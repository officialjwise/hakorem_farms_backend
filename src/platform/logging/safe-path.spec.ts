import { describe, expect, it } from 'vitest';
import { loggedPath, redactPath, REDACTED_SEGMENT } from './safe-path';

const TRACKING = 'trk_6yljiHe2BPtpazu6cUYVRJbwsrlC3z1lzAPYAgAkX4I';

describe('redactPath: what a log or a trace may say of a path no route matched (abuse case 75)', () => {
  it('replaces a segment carrying one of the farm’s link or credential prefixes, however short or cased', () => {
    for (const token of [TRACKING, 'rcp_abc', 'DOC_x', 'quo_1', 'hkdev_DDW.x', 'trk_']) {
      expect(redactPath(`/v1/shop/orders/track/${token}`), token).toBe(`/v1/shop/orders/track/${REDACTED_SEGMENT}`);
    }
  });

  it('replaces any segment of 20 characters or more, a till’s own receipt token and a mistyped token among them', () => {
    expect(redactPath('/v1/shop/receipts/AbCdEfGhIjKlMnOpQrStUv')).toBe(`/v1/shop/receipts/${REDACTED_SEGMENT}`);
    expect(redactPath('/v1/x/12345678901234567890')).toBe(`/v1/x/${REDACTED_SEGMENT}`);
    expect(redactPath('/v1/x/1234567890123456789')).toBe('/v1/x/1234567890123456789');
    expect(redactPath(`/v1/shop/orders/track/${TRACKING.slice(4).replace('_', '%5F')}`)).toBe(`/v1/shop/orders/track/${REDACTED_SEGMENT}`);
    // An id is 36 characters: it is replaced too, as the rule says; a 404's id is not worth a token's risk.
    expect(redactPath('/v1/orders/019a7af0-2909-715a-b693-1e7f6d54975d')).toBe(`/v1/orders/${REDACTED_SEGMENT}`);
  });

  it('keeps short ids and words readable, and the shape of the path', () => {
    expect(redactPath('/v1/no-such-route')).toBe('/v1/no-such-route');
    expect(redactPath('/v1/units/CRATE/')).toBe('/v1/units/CRATE/');
    expect(redactPath('/')).toBe('/');
    expect(redactPath('')).toBe('');
  });
});

describe('loggedPath: the route’s template when one matched, else the redacted path', () => {
  it('names the matched template, the router’s base joined to the route’s path, never the token', () => {
    expect(loggedPath({ baseUrl: '', route: { path: '/v1/shop/orders/track/:token' }, path: `/v1/shop/orders/track/${TRACKING}` })).toBe('/v1/shop/orders/track/:token');
    expect(loggedPath({ baseUrl: '/v1', route: { path: '/shop/receipts/:token' }, path: '/shop/receipts/AbCdEfGhIjKlMnOpQrStUv' })).toBe('/v1/shop/receipts/:token');
  });

  it('falls back to the redacted path when no route matched or the route has no string path', () => {
    expect(loggedPath({ baseUrl: '', route: undefined, path: `/v1/shop/orders/track/${TRACKING}/x` })).toBe(`/v1/shop/orders/track/${REDACTED_SEGMENT}/x`);
    expect(loggedPath({ baseUrl: '', route: { path: /regex/ }, path: `/v1/${TRACKING}` })).toBe(`/v1/${REDACTED_SEGMENT}`);
  });
});
