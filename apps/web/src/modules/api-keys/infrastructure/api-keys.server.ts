import 'server-only';

import { authApiAuthedFetch } from '@/shared/infrastructure/http/auth-api-authed-fetch.server';
import { queryApiAuthedFetch } from '@/shared/infrastructure/http/query-api-authed-fetch.server';

import { apiKeyListSchema, rateLimitStatusSchema } from '../domain/api-key.schemas';
import type { ApiKeyList, RateLimitStatus } from '../domain/api-key.types';
import { apiKeysPath, RATE_LIMIT_STATUS_PATH } from './api-keys-api';

export type ApiKeysPageData = {
  /** `null` when auth-api is unavailable or answers garbage. */
  keys: ApiKeyList | null;
  /** `null` when query-api is unavailable; the page still manages keys without it. */
  status: RateLimitStatus | null;
};

async function loadKeys(): Promise<ApiKeyList | null> {
  const result = await authApiAuthedFetch<unknown>(apiKeysPath());
  if (!result.ok) {
    return null;
  }
  const parsed = apiKeyListSchema.safeParse(result.value);
  return parsed.success ? parsed.data : null;
}

async function loadStatus(): Promise<RateLimitStatus | null> {
  const result = await queryApiAuthedFetch<unknown>(RATE_LIMIT_STATUS_PATH);
  if (!result.ok) {
    return null;
  }
  const parsed = rateLimitStatusSchema.safeParse(result.value);
  return parsed.success ? parsed.data : null;
}

/** Keys (auth-api) and quota (query-api) of the signed-in account, loaded in parallel. */
export async function loadApiKeysPageData(): Promise<ApiKeysPageData> {
  const [keys, status] = await Promise.all([loadKeys(), loadStatus()]);
  return { keys, status };
}
