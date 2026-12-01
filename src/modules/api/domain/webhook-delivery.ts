import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * One delivery of one event to one webhook endpoint (FR-API-008, FR-API-009, docs/API.md section 14). Pure: the signing,
 * the schedule of retries and what an attempt's answer means. The application layer sends and stores.
 */
export type DeliveryStatus = 'PENDING' | 'DELIVERED' | 'FAILED' | 'DEAD';

/** Attempts before a delivery is DEAD, the dead letter queue (SA-10). */
export const MAX_ATTEMPTS = 8;
const MINUTE_MS = 60_000;
/**
 * The wait after each failed attempt, from the first (SA-10, A-437): 1 minute, 5, 30, 2 hours, then 6 hours, the cap.
 * Eight attempts span about 21 hours. The seventh failure is followed by the eighth and last attempt.
 */
export const RETRY_DELAYS_MS = [1, 5, 30, 120, 360, 360, 360].map((minutes) => minutes * MINUTE_MS);
/** A redelivery a person asked for, and a test event, are sent on the next pass. */
export const SIGNATURE_VERSION = 'v1';
/** The window a receiver should accept a signature's time in (docs/API.md section 14): five minutes. */
export const RECEIVER_WINDOW_SECONDS = 300;
/** An endpoint whose last 20 deliveries all died is disabled (docs/API.md section 14). */
export const DISABLE_AFTER_DEAD = 20;
const MS_PER_SECOND = 1_000;
/** Equal jitter: a wait is between three quarters of its step and the whole step. */
const JITTER_SHARE = 0.25;

/**
 * `X-HaKorem-Signature`: `t=<unix seconds>,v1=<hex>`, where v1 is HMAC-SHA-256 keyed with the endpoint's secret over
 * `<t>.<raw body>`. Signing the time with the body lets a receiver refuse a replay outside its window.
 */
export function signatureHeader(signingKey: string, unixSeconds: number, rawBody: string): string {
  const mac = createHmac('sha256', signingKey).update(`${String(unixSeconds)}.${rawBody}`, 'utf8').digest('hex');
  return `t=${String(unixSeconds)},${SIGNATURE_VERSION}=${mac}`;
}

/**
 * What a receiver does (docs/API.md section 14), kept beside the signing so the two never disagree: the signature
 * recomputed over the raw body and compared in constant time, and its time within the window of the receiver's clock.
 */
export function verifySignature(signingKey: string, header: string, rawBody: string, nowUnixSeconds: number): 'VALID' | 'BAD_SIGNATURE' | 'STALE' | 'MALFORMED' {
  const match = /^t=([0-9]{1,12}),v1=([0-9a-f]{64})$/.exec(header);
  if (match === null) return 'MALFORMED';
  const t = Number(match[1]);
  const recomputed = createHmac('sha256', signingKey).update(`${String(t)}.${rawBody}`, 'utf8').digest();
  if (!timingSafeEqual(recomputed, Buffer.from(match[2]!, 'hex'))) return 'BAD_SIGNATURE';
  return Math.abs(nowUnixSeconds - t) > RECEIVER_WINDOW_SECONDS ? 'STALE' : 'VALID';
}

export function unixSeconds(at: Date): number {
  return Math.floor(at.getTime() / MS_PER_SECOND);
}

/** The wait before the next attempt after `attempts` have failed, with equal jitter (`random` in [0, 1)). */
export function retryDelayMs(attempts: number, random: number): number {
  const step = RETRY_DELAYS_MS[Math.min(Math.max(attempts, 1), RETRY_DELAYS_MS.length) - 1]!;
  return Math.round(step * (1 - JITTER_SHARE) + step * JITTER_SHARE * random);
}

/** An attempt's result as the sender saw it: an HTTP status, or no answer at all (timeout, refused, reset). */
export type AttemptResult = { readonly kind: 'ANSWERED'; readonly status: number } | { readonly kind: 'NO_ANSWER'; readonly error: string } | { readonly kind: 'REFUSED'; readonly problem: string };

export interface AfterAttempt {
  readonly status: DeliveryStatus;
  readonly attempts: number;
  readonly nextAttemptAt: Date | null;
  readonly lastResponseStatus: number | null;
  readonly lastError: string | null;
  readonly deliveredAt: Date | null;
}

const OK_LOW = 200;
const OK_HIGH = 299;

/**
 * Any 2xx is delivered; anything else is a failed attempt, retried with backoff until the eighth, then DEAD. A send the
 * sender itself refused (the address is no longer public) counts as an attempt, so it too ends DEAD rather than looping.
 */
export function afterAttempt(previousAttempts: number, result: AttemptResult, now: Date, random: number): AfterAttempt {
  const attempts = previousAttempts + 1;
  const lastResponseStatus = result.kind === 'ANSWERED' ? result.status : null;
  if (result.kind === 'ANSWERED' && result.status >= OK_LOW && result.status <= OK_HIGH) {
    return { status: 'DELIVERED', attempts, nextAttemptAt: null, lastResponseStatus, lastError: null, deliveredAt: now };
  }
  const lastError = result.kind === 'ANSWERED' ? `The endpoint answered ${String(result.status)}` : result.kind === 'NO_ANSWER' ? result.error : `Refused before sending: ${result.problem}`;
  if (attempts >= MAX_ATTEMPTS) {
    return { status: 'DEAD', attempts, nextAttemptAt: null, lastResponseStatus, lastError, deliveredAt: null };
  }
  return { status: 'FAILED', attempts, nextAttemptAt: new Date(now.getTime() + retryDelayMs(attempts, random)), lastResponseStatus, lastError, deliveredAt: null };
}

/** Only a dead delivery is redelivered by a person; it keeps its id, so a receiver that deduplicates sees it once. */
export function canRedeliver(status: DeliveryStatus): boolean {
  return status === 'DEAD';
}
