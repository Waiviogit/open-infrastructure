import 'server-only';

import { env } from '@/config/env';

/** Header query-api reads the internal service key from (docs/spec/rate-limiting.md). */
export const QUERY_API_KEY_HEADER = 'x-api-key';

/**
 * Headers every server-side request from web to query-api must carry: the internal
 * service key, so the site itself is never rate limited. Empty when the key is unset
 * (local development). Add them at fetch time, never into a `'use cache'` key.
 */
export function queryApiServiceHeaders(): Record<string, string> {
  return env.INTERNAL_API_KEY ? { [QUERY_API_KEY_HEADER]: env.INTERNAL_API_KEY } : {};
}
