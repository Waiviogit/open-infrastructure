/**
 * Request rate limits of query-api. Limits are counted per account (API key or access
 * JWT) or per client IP for anonymous callers; the internal service key is not limited.
 * @see docs/spec/rate-limiting.md
 */

export const RATE_LIMIT_MODES = ['off', 'observe', 'enforce'] as const;
export type RateLimitMode = (typeof RATE_LIMIT_MODES)[number];

/** `internal`: our own services; `standard`: free API key / signed-in account; `anon`: per IP. */
export type RateLimitTier = 'internal' | 'standard' | 'anon';

/** Tiers that are counted (the internal tier is never limited). */
export type LimitedTier = Exclude<RateLimitTier, 'internal'>;

export interface TierLimits {
  perMinute: number;
  perDay: number;
}

export const DEFAULT_STANDARD_PER_MINUTE = 300;
export const DEFAULT_STANDARD_PER_DAY = 50_000;
export const DEFAULT_ANON_PER_MINUTE = 60;
export const DEFAULT_ANON_PER_DAY = 5_000;

export const RATE_LIMIT_MINUTE_SEC = 60;
export const RATE_LIMIT_DAY_SEC = 86_400;

/** Counters outlive their window a little, so a late increment never recreates a stale key. */
export const RATE_LIMIT_COUNTER_TTL_SLACK_SEC = 60;

/** How long an API key lookup (hit or miss) stays cached; revocation also drops it. */
export const API_KEY_CACHE_TTL_SEC = 60;

/** `INTERNAL_API_KEY` minimum length: a random secret, not a password. */
export const INTERNAL_API_KEY_MIN_LENGTH = 32;

/** Request header carrying an API key or the internal service key. */
export const API_KEY_HEADER = 'x-api-key';

/** Error `code` values of rate-limit responses (docs/spec/reject-codes.md). */
export const RATE_LIMIT_ERROR_CODES = {
  minute: 'RATE_LIMIT_EXCEEDED',
  day: 'QUOTA_EXCEEDED',
  invalidKey: 'API_KEY_INVALID',
} as const;
