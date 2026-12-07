/** Who uploads, as far as authentication and the upload limit are concerned. */
export type UploadCaller =
  | { kind: 'internal' }
  | {
      kind: 'account';
      account: string;
      via: 'api-key' | 'jwt';
      keyId?: string;
    };

export type CountedUploadCaller = Exclude<UploadCaller, { kind: 'internal' }>;

/** The account behind a verified `opin_sk_` key. */
export interface VerifiedApiKey {
  account: string;
  keyId: string;
}

/** A presented API key is malformed, unknown, revoked or has a wrong secret. */
export class ApiKeyInvalidError extends Error {
  constructor() {
    super('api_key_invalid');
    this.name = 'ApiKeyInvalidError';
  }
}

/** An API key could not be checked: auth-api unreachable, or our service key not accepted. */
export class ApiKeyCheckUnavailableError extends Error {
  constructor(reason: string) {
    super(`api_key_check_unavailable: ${reason}`);
    this.name = 'ApiKeyCheckUnavailableError';
  }
}
