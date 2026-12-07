/**
 * Request rate-limit contract shared by every app that counts callers (query-api requests,
 * ipfs-gateway uploads). Each app keeps its own limits and Redis keys.
 * @see docs/spec/rate-limiting.md
 */

/** `off`: nothing counted; `observe`: count and log, never block; `enforce`: 429 over the limit. */
export const RATE_LIMIT_MODES = ['off', 'observe', 'enforce'] as const;
export type RateLimitMode = (typeof RATE_LIMIT_MODES)[number];

export interface TierLimits {
  perMinute: number;
  perDay: number;
}

export const RATE_LIMIT_MINUTE_SEC = 60;
export const RATE_LIMIT_DAY_SEC = 86_400;

/** Counters outlive their window a little, so a late increment never recreates a stale key. */
export const RATE_LIMIT_COUNTER_TTL_SLACK_SEC = 60;

/** `INTERNAL_API_KEY` minimum length: a random secret, not a password. */
export const INTERNAL_API_KEY_MIN_LENGTH = 32;

/** Request header carrying an API key or the internal service key (lower case, as Node reads it). */
export const API_KEY_HEADER = 'x-api-key';

/** Error `code` values of rate-limit and API key responses (docs/spec/reject-codes.md). */
export const RATE_LIMIT_ERROR_CODES = {
  minute: 'RATE_LIMIT_EXCEEDED',
  day: 'QUOTA_EXCEEDED',
  invalidKey: 'API_KEY_INVALID',
} as const;
