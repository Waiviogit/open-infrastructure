/**
 * Upload limits per account (`POST /upload/image` and `/upload/file` share one counter).
 * Size is capped separately (`upload.constants.ts`, nginx `client_max_body_size`).
 * Shared contract (modes, windows, error codes, header): `@opden-data-layer/clients`.
 * @see docs/apps/ipfs-gateway/spec/upload-rate-limit.md
 */

export const DEFAULT_UPLOADS_PER_MINUTE = 5;
export const DEFAULT_UPLOADS_PER_DAY = 100;

/** How long an API key verification (hit or miss) stays cached; revocation also drops it. */
export const API_KEY_CACHE_TTL_SEC = 60;

/** Budget for one auth-api key verification call. */
export const AUTH_API_VERIFY_TIMEOUT_MS = 3_000;

/** Path of the auth-api key verification route, below `AUTH_API_BASE_URL`. */
export const AUTH_API_VERIFY_PATH = '/auth/v1/internal/api-keys/verify';

/** Error `code` when an API key cannot be checked (auth-api unreachable or misconfigured). */
export const API_KEY_CHECK_UNAVAILABLE_CODE = 'API_KEY_CHECK_UNAVAILABLE';
