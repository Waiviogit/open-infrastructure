/** Maximum local image upload size (50 MiB). */
export const IPFS_UPLOAD_MAX_BYTES = 50 * 1024 * 1024;

/** Maximum generic file / ODL JSON upload size (10 MiB). */
export const IPFS_UPLOAD_FILE_MAX_BYTES = 10 * 1024 * 1024;

export const IPFS_UPLOAD_FIELD_NAME = 'file';

/** ipfs-gateway route with the caller's upload limits and usage (never counted). */
export const IPFS_UPLOAD_LIMITS_PATH = '/upload/rate-limit/me';

/** ipfs-gateway `code` when an API key cannot be checked right now (503). */
export const IPFS_API_KEY_CHECK_UNAVAILABLE_CODE = 'API_KEY_CHECK_UNAVAILABLE';

/** Header carrying an account API key (`opin_sk_…`) to ipfs-gateway. */
export const IPFS_API_KEY_HEADER = 'X-API-Key';
