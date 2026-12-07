import { internalApiKeyMatcher } from './internal-api-key';

const KEY = 'k'.repeat(40);

describe('internalApiKeyMatcher', () => {
  it('matches only the configured key', () => {
    const matches = internalApiKeyMatcher(KEY);

    expect(matches(KEY)).toBe(true);
    expect(matches(`${KEY}x`)).toBe(false);
    expect(matches('')).toBe(false);
  });

  it('matches nothing without a configured key', () => {
    expect(internalApiKeyMatcher(undefined)('anything')).toBe(false);
    expect(internalApiKeyMatcher('')('')).toBe(false);
  });
});
