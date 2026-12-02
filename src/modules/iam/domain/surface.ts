import type { AccountRealm as Realm } from './access-admin';

/**
 * The investor portal on its own subdomain (the owner, 2026-11-23 and 2026-12-02, ADR-0115). The portal's host proxies
 * the API at its own `/v1`, so the investor's `__Host-` cookie is bound to that host and the browser never sends it to
 * the console's API host, nor the console's cookie to the portal. The API also refuses to accept either on the other's
 * host: the portal's host takes only investor sessions, every other host every session but an investor's. With no
 * portal host configured (development, tests) every host takes every realm; staging and production require one.
 */
const EVERY_REALM: readonly Realm[] = ['STAFF', 'CUSTOMER', 'INVESTOR'];
const PORTAL_REALMS: readonly Realm[] = ['INVESTOR'];
const CONSOLE_REALMS: readonly Realm[] = ['STAFF', 'CUSTOMER'];

/** The realm each login opens a session in, so a login is refused on a host that does not take that realm. */
export const LOGIN_REALM: Readonly<Record<string, Realm>> = { loginStaff: 'STAFF', loginCustomer: 'CUSTOMER', loginInvestor: 'INVESTOR' };

/** The host a `Host` header names, lower case and without its port; null for none. */
export function hostName(header: string | undefined): string | null {
  if (header === undefined || header.trim() === '') return null;
  const value = header.trim().toLowerCase();
  if (value.startsWith('[')) return value.slice(0, value.indexOf(']') + 1);
  return value.split(':')[0]!;
}

/** The realms whose sessions a request to this host may use. */
export function realmsOnHost(header: string | undefined, portalHost: string | undefined): readonly Realm[] {
  if (portalHost === undefined) return EVERY_REALM;
  return hostName(header) === portalHost ? PORTAL_REALMS : CONSOLE_REALMS;
}
