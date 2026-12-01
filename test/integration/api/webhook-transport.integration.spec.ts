import { createServer, request as httpRequest, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DnsAddressResolver } from '../../../src/modules/api/infrastructure/dns-address-resolver';
import { HttpsWebhookTransport, MAX_ANSWER_BYTES } from '../../../src/modules/api/infrastructure/https-webhook-transport';

/**
 * The outbound webhook adapters (ADR-0113, SC-19), against a local receiver: the POST goes to the address it is handed
 * and nowhere else, never follows a redirect, gives up when the receiver says nothing, and reads a bounded answer; the
 * resolver answers every address of a name, and nothing for one that does not resolve. Plain HTTP stands in for TLS,
 * which is node's own; the production transport is the same class with `node:https`.
 */
const seen: { path: string; headers: IncomingHttpHeaders; body: string }[] = [];
let server: Server;
let port: number;
const transport = new HttpsWebhookTransport(500, httpRequest);
const post = (path: string, host = 'hooks.receiver.invalid') => transport.post({ host, port, path, address: '127.0.0.1', headers: { 'Content-Type': 'application/json', 'X-HaKorem-Delivery-Id': 'd1' }, body: '{"a":1}' });

beforeAll(async () => {
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      seen.push({ path: req.url ?? '', headers: req.headers, body: Buffer.concat(chunks).toString('utf8') });
      if (req.url === '/redirect') {
        res.writeHead(302, { Location: '/elsewhere' });
        res.end();
      } else if (req.url === '/silent') {
        // Never answers: the transport must give up on its own.
      } else if (req.url === '/large') {
        res.writeHead(200);
        res.end(Buffer.alloc(MAX_ANSWER_BYTES * 4, 0x61));
      } else {
        res.writeHead(204);
        res.end();
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

describe('the webhook transport posts to the checked address only', () => {
  it('connects to the address it is handed, with the URL host in the Host header and the body as given', async () => {
    seen.length = 0;
    // The host does not resolve anywhere: the request still arrives, so no lookup of it was made.
    expect(await post('/hooks?team=orders')).toEqual({ kind: 'ANSWERED', status: 204 });
    expect(seen).toEqual([{ path: '/hooks?team=orders', headers: expect.objectContaining({ host: `hooks.receiver.invalid:${String(port)}`, 'x-hakorem-delivery-id': 'd1', 'content-length': '7' }), body: '{"a":1}' }]);
  });

  it('does not follow a redirect: a 3xx is the answer', async () => {
    seen.length = 0;
    expect(await post('/redirect')).toEqual({ kind: 'ANSWERED', status: 302 });
    expect(seen.map((s) => s.path)).toEqual(['/redirect']);
  });

  it('reads a bounded answer, and gives up on a receiver that says nothing or is not there', async () => {
    expect(await post('/large')).toEqual({ kind: 'ANSWERED', status: 200 });
    const silent = await post('/silent');
    expect(silent.kind).toBe('NO_ANSWER');
    const closed = await new HttpsWebhookTransport(500, httpRequest).post({ host: 'hooks.receiver.invalid', port: 1, path: '/', address: '127.0.0.1', headers: {}, body: '{}' });
    expect(closed.kind).toBe('NO_ANSWER');
    expect(await new HttpsWebhookTransport(500, httpRequest).post({ host: '::1', port, path: '/v6', address: '127.0.0.1', headers: {}, body: '{}' })).toEqual({ kind: 'ANSWERED', status: 204 });
    expect(seen.at(-1)!.headers.host).toBe(`[::1]:${String(port)}`);
  });
});

describe('the resolver answers every address of a name', () => {
  it('resolves localhost to a loopback address, and a name under .invalid to nothing', async () => {
    const resolver = new DnsAddressResolver();
    expect((await resolver.resolve('localhost')).some((a) => a === '127.0.0.1' || a === '::1')).toBe(true);
    expect(await resolver.resolve('no-such-host.invalid')).toEqual([]);
    expect(await new DnsAddressResolver(0).resolve('no-such-host.invalid')).toEqual([]);
  });
});
