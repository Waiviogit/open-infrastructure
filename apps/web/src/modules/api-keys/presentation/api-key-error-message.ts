import type { MessageKey } from '@/i18n/types';

import type { ApiKeyErrorCode } from '../domain/api-key.types';

/** Stable action error code → i18n key shown on the API keys page. */
export function apiKeyErrorMessageKey(code: ApiKeyErrorCode): MessageKey {
  return code === 'limit_reached' ? 'api_keys_limit_reached' : 'api_keys_error';
}
