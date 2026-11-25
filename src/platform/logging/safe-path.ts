/**
 * What a log line or a trace may say of a request's path (abuse case 75, A-404). A customer link carries its token in
 * the path (`/shop/orders/track/trk_…`, `/shop/receipts/…`, `/shop/quotes/quo_…`, `/shop/documents/doc_…`), so the raw
 * path is never written: a matched route is named by its template (`/v1/shop/orders/track/:token`), and a path no route
 * matched (a 404, an early refusal) has every segment that could be a secret replaced.
 */

/** The placeholder for a segment that could be a secret. */
export const REDACTED_SEGMENT = ':redacted';

/**
 * A segment that begins like one of the farm's tokens: the shape `issueLinkToken` requires of every link prefix (two to
 * eight letters and `_`: `trk_`, `rcp_`, `doc_`, `quo_`, and any prefix minted later), the device credential's `hkdev_`
 * among them, in any case. Route segments are words joined by hyphens, so none begins like this.
 */
const TOKEN_PREFIX = /^[a-z]{2,8}_/i;
/** A segment this long could be a token without a prefix (a till's receipt token is 22 to 86 characters). */
const LONG_SEGMENT = 20;

function couldBeSecret(segment: string): boolean {
  return segment.length >= LONG_SEGMENT || TOKEN_PREFIX.test(segment);
}

/** The path with every segment that could be a secret replaced by `:redacted`; short ids and words stay readable. */
export function redactPath(path: string): string {
  return path
    .split('/')
    .map((segment) => (segment !== '' && couldBeSecret(segment) ? REDACTED_SEGMENT : segment))
    .join('/');
}

/** The parts of an Express request this reads. */
export interface RoutedRequest {
  readonly baseUrl: string;
  readonly path: string;
  readonly route?: { readonly path?: unknown } | undefined;
}

/** The matched route's template (the router's base joined to the route's path), or the redacted path when none matched. */
export function loggedPath(req: RoutedRequest): string {
  const template = req.route?.path;
  return typeof template === 'string' ? `${req.baseUrl}${template}` : redactPath(req.path);
}
