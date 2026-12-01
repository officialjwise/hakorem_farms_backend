import { request as httpsRequest } from 'node:https';
import type { IncomingMessage } from 'node:http';
import type { WebhookRequest, WebhookTransport } from '../application/webhook-store';

/** docs/API.md section 14: success is a 2xx within ten seconds. */
export const WEBHOOK_TIMEOUT_MS = 10_000;
/** The most of an answer read: its status is what counts, the rest is drained and dropped (SC-19). */
export const MAX_ANSWER_BYTES = 64 * 1_024;
const HTTPS_PORT = 443;

/** The request function, `node:https`'s by default; a test hands in `node:http`'s to talk to a local receiver. */
export type RequestFunction = typeof httpsRequest;

/**
 * The outbound webhook POST (ADR-0113, SC-19). The connection is made to the address the caller checked and to nothing
 * else (no lookup happens here), while the Host header and the TLS server name stay the URL's host, so the certificate
 * is still checked against the name. Redirects are not followed (a 3xx is a failed attempt), the whole attempt times
 * out, and no more than 64 KB of the answer is read.
 */
export class HttpsWebhookTransport implements WebhookTransport {
  constructor(
    private readonly timeoutMs: number = WEBHOOK_TIMEOUT_MS,
    private readonly request: RequestFunction = httpsRequest,
  ) {}

  post(req: WebhookRequest): Promise<{ readonly kind: 'ANSWERED'; readonly status: number } | { readonly kind: 'NO_ANSWER'; readonly error: string }> {
    return new Promise((resolve) => {
      const literal = /^[0-9.]+$/.test(req.host) || req.host.includes(':');
      const hostHeader = `${req.host.includes(':') ? `[${req.host}]` : req.host}${req.port === HTTPS_PORT ? '' : `:${String(req.port)}`}`;
      const call = this.request(
        {
          host: req.address,
          // TLS checks the certificate against this name; an IP literal is checked as itself (no SNI for an address).
          ...(literal ? {} : { servername: req.host }),
          port: req.port,
          path: req.path,
          method: 'POST',
          headers: { ...req.headers, Host: hostHeader, 'Content-Length': String(Buffer.byteLength(req.body, 'utf8')) },
          timeout: this.timeoutMs,
          agent: false,
        },
        (answer: IncomingMessage) => {
          let read = 0;
          answer.on('data', (chunk: Buffer) => {
            read += chunk.length;
            if (read > MAX_ANSWER_BYTES) answer.destroy();
          });
          answer.on('close', () => resolve({ kind: 'ANSWERED', status: answer.statusCode ?? 0 }));
          answer.on('error', () => resolve({ kind: 'ANSWERED', status: answer.statusCode ?? 0 }));
        },
      );
      const timer = setTimeout(() => call.destroy(new Error(`no answer within ${String(this.timeoutMs)} ms`)), this.timeoutMs);
      call.on('timeout', () => call.destroy(new Error(`no answer within ${String(this.timeoutMs)} ms`)));
      call.on('error', (error: Error) => resolve({ kind: 'NO_ANSWER', error: error.message }));
      call.on('close', () => clearTimeout(timer));
      call.end(req.body);
    });
  }
}
