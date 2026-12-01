import 'server-only';

import type { Result } from '@/shared/domain/result';
import { authApiUrl } from '@/shared/infrastructure/auth/bff-proxy';
import { authedJsonFetch, type AuthedFetchError } from '@/shared/infrastructure/http/authed-json-fetch.server';

export type AuthApiAuthedError = AuthedFetchError;

/**
 * Authenticated fetch to auth-api (`/auth/v1{path}`, Bearer from the access cookie), over the
 * internal network like the auth BFF routes. Never throws.
 */
export function authApiAuthedFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<Result<T, AuthApiAuthedError>> {
  return authedJsonFetch<T>(authApiUrl(path), init);
}
