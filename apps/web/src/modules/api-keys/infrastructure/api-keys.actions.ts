'use server';

import { fail, ok, type Result } from '@/shared/domain/result';
import { authApiAuthedFetch } from '@/shared/infrastructure/http/auth-api-authed-fetch.server';

import { apiKeyIdSchema, apiKeyLabelSchema, createdApiKeySchema } from '../domain/api-key.schemas';
import type { ApiKeyError, CreatedApiKey } from '../domain/api-key.types';
import { apiKeysPath, mapApiKeyError } from './api-keys-api';

type ApiKeyResult<T> = Promise<Result<T, ApiKeyError>>;

export async function createApiKeyAction(label: string): ApiKeyResult<CreatedApiKey> {
  const parsedLabel = apiKeyLabelSchema.safeParse(label);
  if (!parsedLabel.success) {
    return fail({ code: 'invalid' });
  }
  const result = await authApiAuthedFetch<unknown>(apiKeysPath(), {
    method: 'POST',
    body: JSON.stringify({ label: parsedLabel.data }),
  });
  if (!result.ok) {
    return fail(mapApiKeyError(result.error));
  }
  const created = createdApiKeySchema.safeParse(result.value);
  return created.success ? ok(created.data) : fail({ code: 'http_error' });
}

export async function revokeApiKeyAction(keyId: string): ApiKeyResult<null> {
  const parsedId = apiKeyIdSchema.safeParse(keyId);
  if (!parsedId.success) {
    return fail({ code: 'invalid' });
  }
  const result = await authApiAuthedFetch<void>(apiKeysPath(parsedId.data), {
    method: 'DELETE',
  });
  return result.ok ? ok(null) : fail(mapApiKeyError(result.error));
}
