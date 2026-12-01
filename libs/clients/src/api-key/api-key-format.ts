import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Secret API key format: `opin_sk_<key_id>_<secret>` (open infrastructure, secret key).
 * `key_id` is public (lookup, lists, logs); only the SHA-256 of `secret` is stored.
 * auth-api issues keys and query-api verifies them through this one module, so the
 * two cannot drift apart.
 * @see docs/spec/rate-limiting.md
 */
export const API_KEY_PREFIX = 'opin_sk_';

/**
 * Trailing secret characters kept in clear so the owner can tell keys apart
 * (16 of 256 bits; the rest stays secret).
 */
export const API_KEY_HINT_LENGTH = 4;

const API_KEY_ID_BYTES = 6;
const API_KEY_SECRET_BYTES = 32;
const HEX_CHARS_PER_BYTE = 2;

export const API_KEY_ID_LENGTH = API_KEY_ID_BYTES * HEX_CHARS_PER_BYTE;
export const API_KEY_SECRET_LENGTH = API_KEY_SECRET_BYTES * HEX_CHARS_PER_BYTE;

const API_KEY_PATTERN = new RegExp(
  `^${API_KEY_PREFIX}([0-9a-f]{${API_KEY_ID_LENGTH}})_([0-9a-f]{${API_KEY_SECRET_LENGTH}})$`,
);

const KEY_ID_PATTERN = new RegExp(`^[0-9a-f]{${API_KEY_ID_LENGTH}}$`);

export interface ParsedApiKey {
  keyId: string;
  secret: string;
}

export interface GeneratedApiKey extends ParsedApiKey {
  /** Full key shown to the owner once; never stored. */
  key: string;
  secretHash: string;
  /** Last {@link API_KEY_HINT_LENGTH} characters of the secret, stored for display. */
  secretHint: string;
}

export function hashApiKeySecret(secret: string): string {
  return createHash('sha256').update(secret, 'utf8').digest('hex');
}

export function generateApiKey(): GeneratedApiKey {
  const keyId = randomBytes(API_KEY_ID_BYTES).toString('hex');
  const secret = randomBytes(API_KEY_SECRET_BYTES).toString('hex');
  return {
    keyId,
    secret,
    key: `${API_KEY_PREFIX}${keyId}_${secret}`,
    secretHash: hashApiKeySecret(secret),
    secretHint: secret.slice(-API_KEY_HINT_LENGTH),
  };
}

/** True when the value claims to be an API key (prefix only); use {@link parseApiKey} to validate it. */
export function looksLikeApiKey(value: string): boolean {
  return value.startsWith(API_KEY_PREFIX);
}

export function parseApiKey(value: string): ParsedApiKey | null {
  const match = API_KEY_PATTERN.exec(value.trim());
  if (!match) {
    return null;
  }
  return { keyId: match[1], secret: match[2] };
}

export function isApiKeyId(value: string): boolean {
  return KEY_ID_PATTERN.test(value);
}

/** Constant-time comparison of a presented secret with a stored hex hash. */
export function isApiKeySecretValid(secret: string, secretHash: string): boolean {
  const presented = Buffer.from(hashApiKeySecret(secret), 'hex');
  const stored = Buffer.from(secretHash, 'hex');
  if (presented.length !== stored.length) {
    return false;
  }
  return timingSafeEqual(presented, stored);
}

/** Masked key for lists: start and end, `opin_sk_<key_id>…<hint>`. */
export function apiKeyPreview(keyId: string, secretHint: string): string {
  return `${API_KEY_PREFIX}${keyId}…${secretHint}`;
}
