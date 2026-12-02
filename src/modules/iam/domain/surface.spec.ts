import { describe, expect, it } from 'vitest';
import { hostName, LOGIN_REALM, realmsOnHost } from './surface';

const PORTAL = 'investors.hakoremfarms.com';

describe('which sessions a host takes (the owner, 2026-12-02: the investor portal on its own subdomain)', () => {
  it('takes only investor sessions on the portal\'s host, whatever the case or port the browser sent', () => {
    expect(realmsOnHost(PORTAL, PORTAL)).toEqual(['INVESTOR']);
    expect(realmsOnHost('Investors.HaKoremFarms.com:443', PORTAL)).toEqual(['INVESTOR']);
  });

  it('takes every session but an investor\'s on any other host: the console\'s API host, the internal route, no host at all', () => {
    for (const host of ['api.hakoremfarms.com', 'api-green:3000', 'investors.hakoremfarms.com.evil.test', undefined]) {
      expect(realmsOnHost(host, PORTAL), String(host)).toEqual(['STAFF', 'CUSTOMER']);
    }
  });

  it('takes every realm on every host when no portal host is configured (development and tests; required in staging and production)', () => {
    expect(realmsOnHost('localhost:3000', undefined)).toEqual(['STAFF', 'CUSTOMER', 'INVESTOR']);
  });

  it('reads a host name from a Host header without its port, lower case, and nothing from an empty one', () => {
    expect(hostName('API.HaKoremFarms.com:8443')).toBe('api.hakoremfarms.com');
    expect(hostName('[::1]:3000')).toBe('[::1]');
    expect(hostName('')).toBeNull();
    expect(hostName(undefined)).toBeNull();
  });

  it('names the realm of each login, so a login is refused on the other surface\'s host', () => {
    expect(LOGIN_REALM).toEqual({ loginStaff: 'STAFF', loginCustomer: 'CUSTOMER', loginInvestor: 'INVESTOR' });
  });
});
