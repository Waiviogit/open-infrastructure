import 'server-only';

import { env } from '@/config/env';
import type { Result } from '@/shared/domain/result';
import { authedJsonFetch, type AuthedFetchError } from '@/shared/infrastructure/http/authed-json-fetch.server';
import { queryApiServiceHeaders } from '@/shared/infrastructure/http/query-api-service-headers.server';

export type QueryApiAuthedError = AuthedFetchError;

function resolveUrl(path: string): string {
  if (path.startsWith('http')) {
    return path;
  }
  const base = env.QUERY_API_URL.replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? '' : '/'}${path}`;
}

/**
 * Authenticated fetch to query-api (Bearer from the access cookie, internal service key).
 * No Next.js HTTP cache. Never throws: network failures and malformed JSON bodies come back
 * as typed errors.
 */
export function queryApiAuthedFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<Result<T, QueryApiAuthedError>> {
  return authedJsonFetch<T>(resolveUrl(path), init, queryApiServiceHeaders());
}
