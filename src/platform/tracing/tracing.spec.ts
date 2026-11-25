import { describe, expect, it } from 'vitest';
import { outgoingUrl } from './tracing';

describe('outgoingUrl: an outgoing call’s address as a span may hold it (abuse case 75)', () => {
  it('keeps the scheme, host, port and short segments, redacts a segment that could be a token, and drops the query', () => {
    expect(outgoingUrl({ protocol: 'https:', hostname: 'api.paystack.co', port: 443, path: '/transaction/verify/HK-019a7afd-92aa-7afb-a034-b88d3113316b?x=1' })).toBe('https://api.paystack.co:443/transaction/verify/:redacted');
    expect(outgoingUrl({ protocol: 'https:', hostname: 'sms.example', path: '/messages' })).toBe('https://sms.example/messages');
    expect(outgoingUrl({ host: 'localhost', port: '', path: null })).toBe('http://localhost/');
    expect(outgoingUrl({})).toBe('http://localhost/');
  });
});
