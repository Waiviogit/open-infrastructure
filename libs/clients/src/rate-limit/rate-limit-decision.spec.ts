import { decideRateLimit, fixedWindow } from './rate-limit-decision';

const MINUTE = { limit: 10, resetSec: 30 };
const DAY = { limit: 100, resetSec: 3600 };

describe('fixedWindow', () => {
  it('returns the bucket and the seconds left in it', () => {
    expect(fixedWindow(125_000, 60)).toEqual({ bucket: 2, resetSec: 55 });
    expect(fixedWindow(120_000, 60)).toEqual({ bucket: 2, resetSec: 60 });
  });
});

describe('decideRateLimit', () => {
  it('allows up to and including the limit', () => {
    const decision = decideRateLimit({ ...MINUTE, count: 10 }, { ...DAY, count: 10 });

    expect(decision).toEqual({
      allowed: true,
      exceeded: null,
      firstOverflow: false,
      limit: 10,
      remaining: 0,
      resetSec: 30,
    });
  });

  it('blocks over the minute limit and flags only the first overflow', () => {
    const first = decideRateLimit({ ...MINUTE, count: 11 }, { ...DAY, count: 11 });
    const second = decideRateLimit({ ...MINUTE, count: 12 }, { ...DAY, count: 12 });

    expect(first).toMatchObject({ allowed: false, exceeded: 'minute', firstOverflow: true });
    expect(second).toMatchObject({ allowed: false, exceeded: 'minute', firstOverflow: false });
    expect(first.resetSec).toBe(30);
  });

  it('reports the day quota when both windows are exceeded', () => {
    const decision = decideRateLimit({ ...MINUTE, count: 50 }, { ...DAY, count: 101 });

    expect(decision).toMatchObject({
      allowed: false,
      exceeded: 'day',
      firstOverflow: true,
      limit: 100,
      remaining: 0,
      resetSec: 3600,
    });
  });

  it('reports the window with fewer requests left', () => {
    const decision = decideRateLimit({ ...MINUTE, count: 1 }, { ...DAY, count: 95 });

    expect(decision).toMatchObject({ allowed: true, limit: 100, remaining: 5, resetSec: 3600 });
  });
});
