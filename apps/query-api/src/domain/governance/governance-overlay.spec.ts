import {
  DEFAULT_GOVERNANCE_CACHE_SEGMENT,
  InvalidGovernanceAdminError,
  governanceOverlayCacheSegment,
  parseGovernanceOverlay,
} from './governance-overlay';

describe('parseGovernanceOverlay', () => {
  it('returns undefined when both values are empty', () => {
    expect(parseGovernanceOverlay({})).toBeUndefined();
    expect(
      parseGovernanceOverlay({ objectId: '  ', admin: '' }),
    ).toBeUndefined();
    expect(
      parseGovernanceOverlay({ objectId: null, admin: null }),
    ).toBeUndefined();
  });

  it('keeps only the values that are set', () => {
    expect(parseGovernanceOverlay({ objectId: ' gov-1 ' })).toEqual({
      objectId: 'gov-1',
    });
    expect(parseGovernanceOverlay({ admin: 'alice' })).toEqual({
      admin: 'alice',
    });
  });

  it('normalizes the admin account', () => {
    expect(parseGovernanceOverlay({ admin: ' @Grampa ' })).toEqual({
      admin: 'grampa',
    });
  });

  it('rejects an admin that is not a Hive account name', () => {
    expect(() => parseGovernanceOverlay({ admin: 'not_valid!' })).toThrow(
      InvalidGovernanceAdminError,
    );
    expect(() =>
      parseGovernanceOverlay({ objectId: 'gov-1', admin: 'ab' }),
    ).toThrow(InvalidGovernanceAdminError);
  });
});

describe('governanceOverlayCacheSegment', () => {
  it('uses the default segment without an overlay', () => {
    expect(governanceOverlayCacheSegment(undefined)).toBe(
      DEFAULT_GOVERNANCE_CACHE_SEGMENT,
    );
    expect(governanceOverlayCacheSegment({})).toBe(
      DEFAULT_GOVERNANCE_CACHE_SEGMENT,
    );
  });

  it('is stable for the same overlay', () => {
    expect(
      governanceOverlayCacheSegment({ objectId: 'gov-1', admin: 'alice' }),
    ).toBe(
      governanceOverlayCacheSegment({ objectId: 'gov-1', admin: 'alice' }),
    );
  });

  it('differs between object id, admin and their combination', () => {
    const segments = new Set([
      governanceOverlayCacheSegment({ objectId: 'alice' }),
      governanceOverlayCacheSegment({ admin: 'alice' }),
      governanceOverlayCacheSegment({ objectId: 'gov-1', admin: 'alice' }),
      governanceOverlayCacheSegment({ objectId: 'gov-1', admin: 'bob' }),
    ]);

    expect(segments.size).toBe(4);
    expect(segments.has(DEFAULT_GOVERNANCE_CACHE_SEGMENT)).toBe(false);
  });

  it('never puts raw values into the segment', () => {
    expect(
      governanceOverlayCacheSegment({ objectId: 'gov:1', admin: 'alice' }),
    ).toMatch(/^[0-9a-f]{16}$/);
  });
});
