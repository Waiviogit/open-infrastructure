import type { MessageKey } from '@/i18n/types';

/**
 * ipfs-gateway counts uploads per account (5 a minute, 100 a UTC day) and answers 429
 * with `code` `RATE_LIMIT_EXCEEDED` or `QUOTA_EXCEEDED`.
 * @see docs/apps/ipfs-gateway/spec/upload-rate-limit.md
 */
export type IpfsUploadLimitError = 'rate_limited' | 'upload_quota_exceeded';

const HTTP_TOO_MANY_REQUESTS = 429;
const GATEWAY_QUOTA_EXCEEDED_CODE = 'QUOTA_EXCEEDED';

const MESSAGE_KEYS: Record<IpfsUploadLimitError, MessageKey> = {
  rate_limited: 'ipfs_upload_rate_limited',
  upload_quota_exceeded: 'ipfs_upload_quota_exceeded',
};

/** The limit error of an ipfs-gateway upload response, or `null` when it is not a 429. */
export async function ipfsUploadLimitError(
  res: Response,
): Promise<IpfsUploadLimitError | null> {
  if (res.status !== HTTP_TOO_MANY_REQUESTS) {
    return null;
  }
  const body: unknown = await res.json().catch(() => null);
  const code =
    typeof body === 'object' && body !== null
      ? (body as { code?: unknown }).code
      : null;
  return code === GATEWAY_QUOTA_EXCEEDED_CODE
    ? 'upload_quota_exceeded'
    : 'rate_limited';
}

/** Message for an upload limit error code; `null` for any other code. */
export function ipfsUploadLimitMessageKey(
  code: string | undefined,
): MessageKey | null {
  return code === 'rate_limited' || code === 'upload_quota_exceeded'
    ? MESSAGE_KEYS[code]
    : null;
}
