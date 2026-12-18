import { governanceOverlayCacheSegment } from '../domain/governance/governance-overlay';
import { redisKey } from './redis-keys';

describe('redisKey.affiliateGovernanceCodes', () => {
  it('uses a v3 segment keyed by the governance overlay segment', () => {
    expect(
      redisKey.affiliateGovernanceCodes(
        'rxt-waiviodev-governance',
        governanceOverlayCacheSegment(undefined),
      ),
    ).toBe(
      'query-api:cache:affiliate-codes:governance:v3:rxt-waiviodev-governance:default',
    );
  });

  it('separates requests with and without a governance admin', () => {
    const plain = redisKey.affiliateGovernanceCodes(
      'gov',
      governanceOverlayCacheSegment(undefined),
    );
    const asAdmin = redisKey.affiliateGovernanceCodes(
      'gov',
      governanceOverlayCacheSegment({ admin: 'alice' }),
    );

    expect(asAdmin).not.toBe(plain);
  });
});

describe('governance-dependent projection caches', () => {
  const plain = governanceOverlayCacheSegment(undefined);
  const asAdmin = governanceOverlayCacheSegment({ admin: 'alice' });

  it('keys ref expansions by governance overlay', () => {
    expect(
      redisKey.objectRefExpansion(plain, 'p', 'en-US', 'anon', 'r1'),
    ).not.toBe(
      redisKey.objectRefExpansion(asAdmin, 'p', 'en-US', 'anon', 'r1'),
    );
  });

  it('keys list item counts by governance overlay', () => {
    expect(redisKey.listItemCount(plain, 'p', 'list-1')).not.toBe(
      redisKey.listItemCount(asAdmin, 'p', 'list-1'),
    );
  });
});
