import { isIPv6 } from 'node:net';

const IPV6_HEXTETS = 8;
/** One IPv6 client usually owns a whole /64, so counting by full address is trivially bypassed. */
const IPV6_COUNTED_PREFIX_HEXTETS = 4;
const HEX_RADIX = 16;
const BITS_PER_OCTET = 8;

function toHextets(part: string): string[] {
  if (!part) {
    return [];
  }
  const groups = part.split(':');
  const last = groups[groups.length - 1];
  if (!last.includes('.')) {
    return groups;
  }
  const [a, b, c, d] = last.split('.').map(Number);
  return [
    ...groups.slice(0, -1),
    ((a << BITS_PER_OCTET) | b).toString(HEX_RADIX),
    ((c << BITS_PER_OCTET) | d).toString(HEX_RADIX),
  ];
}

function expandIpv6(ip: string): string[] {
  const address = ip.toLowerCase().split('%')[0];
  const gap = address.indexOf('::');
  if (gap === -1) {
    return toHextets(address);
  }
  const head = toHextets(address.slice(0, gap));
  const tail = toHextets(address.slice(gap + 2));
  const zeros = new Array<string>(IPV6_HEXTETS - head.length - tail.length).fill('0');
  return [...head, ...zeros, ...tail];
}

/**
 * The unit an anonymous caller is counted by: the IPv4 address itself, or the /64
 * prefix of an IPv6 address in canonical form (`2001:db8:0:1::/64`).
 */
export function rateLimitIpSubject(ip: string): string {
  if (!isIPv6(ip)) {
    return ip;
  }
  const prefix = expandIpv6(ip)
    .slice(0, IPV6_COUNTED_PREFIX_HEXTETS)
    .map((hextet) => parseInt(hextet, HEX_RADIX).toString(HEX_RADIX));
  return `${prefix.join(':')}::/64`;
}
