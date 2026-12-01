/** API key as auth-api lists it: never contains the secret. */
export type ApiKey = {
  keyId: string;
  /** Masked key, start and end (`opin_sk_<keyId>…<last 4>`). */
  preview: string;
  label: string;
  createdAt: string;
};

export type ApiKeyList = {
  items: ApiKey[];
  maxActive: number;
};

/** Returned once, on creation: `key` is the full secret key. */
export type CreatedApiKey = ApiKey & { key: string };

/** Request limits of the account (query-api `GET /rate-limit/me`). */
export type RateLimitStatus = {
  tier: 'standard' | 'anon';
  limits: { perMinute: number; perDay: number };
  usage: { minute: number; day: number } | null;
};

export type ApiKeyErrorCode =
  | 'unauthorized'
  | 'limit_reached'
  | 'not_found'
  | 'invalid'
  | 'network'
  | 'http_error';

export type ApiKeyError = { code: ApiKeyErrorCode };
