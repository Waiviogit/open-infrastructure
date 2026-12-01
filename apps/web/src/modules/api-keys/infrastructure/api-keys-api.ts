import type { AuthedFetchError } from '@/shared/infrastructure/http/authed-json-fetch.server';

import type { ApiKeyError } from '../domain/api-key.types';

const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;

const LIMIT_REACHED_API_CODE = 'API_KEYS_LIMIT_REACHED';

/** auth-api path (under `/auth/v1`). */
export function apiKeysPath(keyId?: string): string {
  return keyId ? `/api-keys/${encodeURIComponent(keyId)}` : '/api-keys';
}

/** query-api path of the account's limits and usage. */
export const RATE_LIMIT_STATUS_PATH = '/query/v1/rate-limit/me';

/** Backend failure → stable code the page maps to an i18n message. */
export function mapApiKeyError(error: AuthedFetchError): ApiKeyError {
  if (error.code !== 'http_error') {
    return { code: error.code };
  }
  if (error.status === HTTP_UNAUTHORIZED) {
    return { code: 'unauthorized' };
  }
  if (error.status === HTTP_NOT_FOUND) {
    return { code: 'not_found' };
  }
  if (error.status === HTTP_CONFLICT && error.apiCode === LIMIT_REACHED_API_CODE) {
    return { code: 'limit_reached' };
  }
  if (error.status === HTTP_BAD_REQUEST) {
    return { code: 'invalid' };
  }
  return { code: 'http_error' };
}
