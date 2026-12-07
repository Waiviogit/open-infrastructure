/**
 * Request rate limits of query-api. Limits are counted per account (API key or access
 * JWT) or per client IP for anonymous callers; the internal service key is not limited.
 * Shared contract (modes, windows, error codes, header): `@opden-data-layer/clients`.
 * @see docs/spec/rate-limiting.md
 */

/** `internal`: our own services; `standard`: free API key / signed-in account; `anon`: per IP. */
export type RateLimitTier = 'internal' | 'standard' | 'anon';

/** Tiers that are counted (the internal tier is never limited). */
export type LimitedTier = Exclude<RateLimitTier, 'internal'>;

export const DEFAULT_STANDARD_PER_MINUTE = 300;
export const DEFAULT_STANDARD_PER_DAY = 50_000;
export const DEFAULT_ANON_PER_MINUTE = 60;
export const DEFAULT_ANON_PER_DAY = 5_000;

/** How long an API key lookup (hit or miss) stays cached; revocation also drops it. */
export const API_KEY_CACHE_TTL_SEC = 60;
