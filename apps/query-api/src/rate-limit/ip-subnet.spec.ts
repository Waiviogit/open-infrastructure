import { rateLimitIpSubject } from './ip-subnet';

describe('rateLimitIpSubject', () => {
  it('keeps an IPv4 address as is', () => {
    expect(rateLimitIpSubject('203.0.113.7')).toBe('203.0.113.7');
  });

  it.each([
    ['2001:db8:0:1:aaaa:bbbb:cccc:dddd', '2001:db8:0:1::/64'],
    ['2001:DB8:0:1::5', '2001:db8:0:1::/64'],
    ['2001:0db8:0000:0001:0000:0000:0000:0001', '2001:db8:0:1::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
    ['fe80::1%eth0', 'fe80:0:0:0::/64'],
    ['64:ff9b::192.0.2.33', '64:ff9b:0:0::/64'],
  ])('groups %s by its /64 prefix', (ip, expected) => {
    expect(rateLimitIpSubject(ip)).toBe(expected);
  });

  it('puts two addresses of one /64 into the same subject', () => {
    expect(rateLimitIpSubject('2001:db8:1:2::a')).toBe(rateLimitIpSubject('2001:db8:1:2:ffff::b'));
  });
});
