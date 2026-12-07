import { createHash, timingSafeEqual } from 'node:crypto';

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

/**
 * Builds a constant-time check for the internal service key (`INTERNAL_API_KEY`).
 * Without a configured key nothing matches.
 */
export function internalApiKeyMatcher(
  internalKey: string | undefined,
): (value: string) => boolean {
  if (!internalKey) {
    return () => false;
  }
  const expected = sha256(internalKey);
  return (value) => timingSafeEqual(sha256(value), expected);
}
