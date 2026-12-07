/** Pure fixed-window math and the allow / deny decision (no Redis, no Nest). */

export interface FixedWindow {
  bucket: number;
  /** Seconds until this window ends. */
  resetSec: number;
}

export function fixedWindow(nowMs: number, windowSec: number): FixedWindow {
  const nowSec = Math.floor(nowMs / 1000);
  return {
    bucket: Math.floor(nowSec / windowSec),
    resetSec: windowSec - (nowSec % windowSec),
  };
}

export interface WindowCount {
  count: number;
  limit: number;
  resetSec: number;
}

export type ExceededWindow = 'minute' | 'day';

export interface RateLimitDecision {
  allowed: boolean;
  exceeded: ExceededWindow | null;
  /** True only for the first request over the limit in its window (log once per window). */
  firstOverflow: boolean;
  /** Values of the more constrained window, for `RateLimit-*` headers. */
  limit: number;
  remaining: number;
  resetSec: number;
}

function remainingOf(window: WindowCount): number {
  return Math.max(0, window.limit - window.count);
}

/** The day quota wins over the minute limit: its wait is the one the client must respect. */
export function decideRateLimit(minute: WindowCount, day: WindowCount): RateLimitDecision {
  const exceeded: ExceededWindow | null =
    day.count > day.limit ? 'day' : minute.count > minute.limit ? 'minute' : null;
  const reported =
    exceeded === 'day'
      ? day
      : exceeded === 'minute'
        ? minute
        : remainingOf(day) < remainingOf(minute)
          ? day
          : minute;
  return {
    allowed: exceeded === null,
    exceeded,
    firstOverflow: exceeded !== null && reported.count === reported.limit + 1,
    limit: reported.limit,
    remaining: remainingOf(reported),
    resetSec: reported.resetSec,
  };
}
