import { describe, expect, it } from 'vitest';
import { addressProblem, MAX_URL_LENGTH, parseIpv4, parseIpv6, resolvedProblem, webhookTarget } from './webhook-url';

describe('a webhook URL reaches only public addresses (FR-API-010, SC-19, abuse case 80)', () => {
  it('refuses http, a user name or password, an internal name, a malformed or overlong URL', () => {
    expect(webhookTarget('http://example.com/hook')).toEqual({ ok: false, problem: 'NOT_HTTPS' });
    expect(webhookTarget('https://user:pw@hooks.example.com/')).toEqual({ ok: false, problem: 'CREDENTIALS' });
    expect(webhookTarget('https://intranet/hook')).toEqual({ ok: false, problem: 'INTERNAL_NAME' });
    expect(webhookTarget('https://localhost/hook')).toEqual({ ok: false, problem: 'INTERNAL_NAME' });
    expect(webhookTarget('https://api.localhost/hook')).toEqual({ ok: false, problem: 'INTERNAL_NAME' });
    expect(webhookTarget('not a url')).toEqual({ ok: false, problem: 'MALFORMED' });
    expect(webhookTarget(`https://hooks.example.com/${'a'.repeat(MAX_URL_LENGTH)}`)).toEqual({ ok: false, problem: 'TOO_LONG' });
  });

  it('refuses a literal loopback, private or link-local address however it is spelled', () => {
    expect(webhookTarget('https://127.0.0.1/hook')).toEqual({ ok: false, problem: 'LOOPBACK' });
    expect(webhookTarget('https://0x7f.1/hook')).toEqual({ ok: false, problem: 'LOOPBACK' });
    expect(webhookTarget('https://2130706433/hook')).toEqual({ ok: false, problem: 'LOOPBACK' });
    expect(webhookTarget('https://10.0.0.5/hook')).toEqual({ ok: false, problem: 'PRIVATE' });
    expect(webhookTarget('https://169.254.169.254/latest/meta-data/')).toEqual({ ok: false, problem: 'LINK_LOCAL' });
    expect(webhookTarget('https://[::1]/hook')).toEqual({ ok: false, problem: 'LOOPBACK' });
    expect(webhookTarget('https://[::ffff:10.1.2.3]/hook')).toEqual({ ok: false, problem: 'PRIVATE' });
  });

  it('takes a public name or literal, keeping the path, the query and the port, and dropping the fragment', () => {
    expect(webhookTarget('https://hooks.example.com/hakorem?team=ops#x')).toEqual({ ok: true, target: { url: 'https://hooks.example.com/hakorem?team=ops', host: 'hooks.example.com', port: 443, path: '/hakorem?team=ops', literal: false } });
    expect(webhookTarget('https://203.0.113.10:8443/in')).toEqual({ ok: true, target: { url: 'https://203.0.113.10:8443/in', host: '203.0.113.10', port: 8443, path: '/in', literal: true } });
    expect(webhookTarget('https://[2001:db8::7]/in')).toMatchObject({ ok: true, target: { host: '2001:db8::7', literal: true } });
  });

  it('names the problem of each kind of IPv4 address, and passes a public one', () => {
    const cases: [string, string | null][] = [
      ['0.0.0.0', 'UNSPECIFIED'],
      ['127.8.9.10', 'LOOPBACK'],
      ['10.0.0.5', 'PRIVATE'],
      ['172.16.0.1', 'PRIVATE'],
      ['172.31.255.255', 'PRIVATE'],
      ['172.32.0.1', null],
      ['172.15.0.1', null],
      ['192.168.1.1', 'PRIVATE'],
      ['192.169.1.1', null],
      ['100.64.0.1', 'PRIVATE'],
      ['100.127.0.1', 'PRIVATE'],
      ['100.128.0.1', null],
      ['100.63.0.1', null],
      ['169.254.1.1', 'LINK_LOCAL'],
      ['169.253.1.1', null],
      ['224.0.0.1', 'MULTICAST'],
      ['239.255.255.255', 'MULTICAST'],
      ['240.0.0.1', 'RESERVED'],
      ['255.255.255.255', 'RESERVED'],
      ['41.66.200.12', null],
    ];
    for (const [address, problem] of cases) expect(addressProblem(address), address).toBe(problem);
  });

  it('names the problem of each kind of IPv6 address, an IPv4 address carried inside judged as itself', () => {
    const cases: [string, string | null][] = [
      ['::', 'UNSPECIFIED'],
      ['::1', 'LOOPBACK'],
      ['::ffff:127.0.0.1', 'LOOPBACK'],
      ['::ffff:7f00:1', 'LOOPBACK'],
      ['::ffff:41.66.200.12', null],
      ['64:ff9b::a00:5', 'PRIVATE'],
      ['64:ff9b::2942:c80c', null],
      ['64:ff9b:1::1', 'RESERVED'],
      ['2002:a00:5::1', 'PRIVATE'],
      ['2002:2942:c80c::1', null],
      ['fc00::1', 'PRIVATE'],
      ['fd12:3456::1', 'PRIVATE'],
      ['fe80::1', 'LINK_LOCAL'],
      ['febf::1', 'LINK_LOCAL'],
      ['fec0::1', 'RESERVED'],
      ['ff02::1', 'MULTICAST'],
      ['::1.2.3.4', 'RESERVED'],
      ['2001:0:4136:e378::1', 'RESERVED'],
      ['2001:db8::1', null],
      ['2a00:1450:4009:81f::200e', null],
    ];
    for (const [address, problem] of cases) expect(addressProblem(address), address).toBe(problem);
    expect(addressProblem('fe80::1%eth0')).toBe('NOT_AN_ADDRESS');
    expect(addressProblem('hooks.example.com')).toBe('NOT_AN_ADDRESS');
  });

  it('reads only well-formed addresses', () => {
    expect(parseIpv4('1.2.3')).toBeNull();
    expect(parseIpv4('01.2.3.4')).toBeNull();
    expect(parseIpv4('256.2.3.4')).toBeNull();
    expect(parseIpv4('1.2.3.4')).toEqual([1, 2, 3, 4]);
    expect(parseIpv6('1:2:3:4:5:6:7:8')).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(parseIpv6('1:2:3:4:5:6:7')).toBeNull();
    expect(parseIpv6('1::2::3')).toBeNull();
    expect(parseIpv6('1:2:3:4::5:6:7:8')).toBeNull();
    expect(parseIpv6('g::1')).toBeNull();
    expect(parseIpv6('::1:x')).toBeNull();
    expect(parseIpv6('::ffff:1.2.3')).toBeNull();
    expect(parseIpv6('1.2.3.4')).toBeNull();
  });

  it('refuses a name that resolved to nothing, or to any address that is not public', () => {
    expect(resolvedProblem([])).toBe('UNRESOLVED');
    expect(resolvedProblem(['203.0.113.10', '10.0.0.5'])).toBe('PRIVATE');
    expect(resolvedProblem(['203.0.113.10', '2001:db8::1'])).toBeNull();
  });
});
