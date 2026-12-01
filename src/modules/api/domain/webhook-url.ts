/**
 * A webhook endpoint's URL and the addresses it may reach (FR-API-010, SC-19). Pure: the application layer resolves the
 * host name and hands the addresses here, at save and again at every send (DNS rebinding), and the transport connects to
 * the address that was checked. Only public unicast addresses pass; everything an attacker could use to reach the farm's
 * own network or the host itself is refused by name.
 */
export type UrlProblem = 'MALFORMED' | 'TOO_LONG' | 'NOT_HTTPS' | 'CREDENTIALS' | 'INTERNAL_NAME';
export type AddressProblem = 'UNSPECIFIED' | 'LOOPBACK' | 'PRIVATE' | 'LINK_LOCAL' | 'MULTICAST' | 'RESERVED' | 'NOT_AN_ADDRESS' | 'UNRESOLVED';
export type WebhookUrlProblem = UrlProblem | AddressProblem;

/** Where a webhook goes: the URL as it will be called, its host (brackets off an IPv6 literal) and port. */
export interface WebhookTarget {
  readonly url: string;
  readonly host: string;
  readonly port: number;
  readonly path: string;
  /** The host is an IP address written in the URL: nothing to resolve. */
  readonly literal: boolean;
}

export const MAX_URL_LENGTH = 2_048;
const HTTPS_PORT = 443;
const IPV4_OCTETS = 4;
const IPV6_HEXTETS = 8;
const BYTE = 255;
const HEXTET = 0xffff;

/** Four decimal octets, nothing else: the form WHATWG URL parsing leaves an IPv4 host in. */
export function parseIpv4(text: string): number[] | null {
  const parts = text.split('.');
  if (parts.length !== IPV4_OCTETS) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^(0|[1-9][0-9]{0,2})$/.test(part)) return null;
    const value = Number(part);
    if (value > BYTE) return null;
    octets.push(value);
  }
  return octets;
}

/** Eight 16-bit groups, with `::` and a trailing dotted IPv4 allowed; a zone index (`%eth0`) is not an address. */
export function parseIpv6(text: string): number[] | null {
  if (!text.includes(':') || text.includes('%')) return null;
  let body = text;
  const lastColon = text.lastIndexOf(':');
  const last = text.slice(lastColon + 1);
  if (last.includes('.')) {
    const v4 = parseIpv4(last);
    if (v4 === null) return null;
    body = `${text.slice(0, lastColon + 1)}${((v4[0]! << 8) | v4[1]!).toString(16)}:${((v4[2]! << 8) | v4[3]!).toString(16)}`;
  }
  const halves = body.split('::');
  if (halves.length > 2) return null;
  const read = (part: string): number[] | null => {
    if (part === '') return [];
    const groups: number[] = [];
    for (const group of part.split(':')) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(group)) return null;
      groups.push(parseInt(group, 16));
    }
    return groups;
  };
  const head = read(halves[0]!);
  const rest = halves.length === 2 ? read(halves[1]!) : [];
  if (head === null || rest === null) return null;
  const known = head.length + rest.length;
  if (halves.length === 1) {
    return known === IPV6_HEXTETS ? head : null;
  }
  if (known >= IPV6_HEXTETS) return null;
  return [...head, ...Array<number>(IPV6_HEXTETS - known).fill(0), ...rest];
}

function ipv4Problem([a, b]: readonly number[]): AddressProblem | null {
  if (a === 0) return 'UNSPECIFIED';
  if (a === 127) return 'LOOPBACK';
  if (a === 10 || (a === 172 && b! >= 16 && b! <= 31) || (a === 192 && b === 168) || (a === 100 && b! >= 64 && b! <= 127)) return 'PRIVATE';
  if (a === 169 && b === 254) return 'LINK_LOCAL';
  if (a! >= 224 && a! <= 239) return 'MULTICAST';
  if (a! >= 240) return 'RESERVED';
  return null;
}

function ipv4Of(high: number, low: number): number[] {
  return [high >> 8, high & BYTE, low >> 8, low & BYTE];
}

function ipv6Problem(g: readonly number[]): AddressProblem | null {
  const zeroUpTo = (n: number) => g.slice(0, n).every((x) => x === 0);
  if (g.every((x) => x === 0)) return 'UNSPECIFIED';
  if (zeroUpTo(7) && g[7] === 1) return 'LOOPBACK';
  // An IPv4 address carried inside IPv6 (mapped, NAT64, 6to4) is judged as that IPv4 address.
  if (zeroUpTo(5) && g[5] === HEXTET) return ipv4Problem(ipv4Of(g[6]!, g[7]!));
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) return ipv4Problem(ipv4Of(g[6]!, g[7]!));
  if (g[0] === 0x2002) return ipv4Problem(ipv4Of(g[1]!, g[2]!));
  const first = g[0]!;
  if ((first & 0xfe00) === 0xfc00) return 'PRIVATE';
  if ((first & 0xffc0) === 0xfe80) return 'LINK_LOCAL';
  if ((first & 0xff00) === 0xff00) return 'MULTICAST';
  // IPv4-compatible (deprecated), site-local (deprecated), Teredo and the NAT64 local-use prefix tunnel or hide where
  // a packet really goes: refused.
  if (zeroUpTo(6) || (first & 0xffc0) === 0xfec0 || (first === 0x2001 && g[1] === 0) || (first === 0x64 && g[1] === 0xff9b)) return 'RESERVED';
  return null;
}

/** Why an address may not be called, or null for a public unicast address. */
export function addressProblem(address: string): AddressProblem | null {
  const v4 = parseIpv4(address);
  if (v4 !== null) return ipv4Problem(v4);
  const v6 = parseIpv6(address);
  if (v6 !== null) return ipv6Problem(v6);
  return 'NOT_AN_ADDRESS';
}

/**
 * Every address a name resolved to must be public: a name that answers one public and one private address is refused,
 * because the connection could be made to either. A name that resolved to nothing is refused too.
 */
export function resolvedProblem(addresses: readonly string[]): AddressProblem | null {
  if (addresses.length === 0) return 'UNRESOLVED';
  for (const address of addresses) {
    const problem = addressProblem(address);
    if (problem !== null) return problem;
  }
  return null;
}

/**
 * The URL as written, checked for its form: HTTPS, no user name or password, no name of a single label (an internal
 * host such as `localhost` or `intranet`). The WHATWG parser writes every IPv4 spelling (`0x7f.1`, `2130706433`) as four
 * decimal octets, so a literal is judged here and a name is resolved by the caller.
 */
export function webhookTarget(raw: string): { readonly ok: true; readonly target: WebhookTarget } | { readonly ok: false; readonly problem: WebhookUrlProblem } {
  if (raw.length > MAX_URL_LENGTH) return { ok: false, problem: 'TOO_LONG' };
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, problem: 'MALFORMED' };
  }
  if (url.protocol !== 'https:') return { ok: false, problem: 'NOT_HTTPS' };
  if (url.username !== '' || url.password !== '') return { ok: false, problem: 'CREDENTIALS' };
  const bracketed = url.hostname.startsWith('[');
  const host = bracketed ? url.hostname.slice(1, -1) : url.hostname;
  const literal = bracketed || parseIpv4(host) !== null;
  if (literal) {
    const problem = addressProblem(host);
    if (problem !== null) return { ok: false, problem };
  } else if (!host.includes('.') || host.endsWith('.localhost')) {
    return { ok: false, problem: 'INTERNAL_NAME' };
  }
  url.hash = '';
  return { ok: true, target: { url: url.href, host, port: url.port === '' ? HTTPS_PORT : Number(url.port), path: `${url.pathname}${url.search}`, literal } };
}
