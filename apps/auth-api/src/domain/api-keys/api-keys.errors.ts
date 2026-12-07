export class ApiKeysLimitReachedError extends Error {
  constructor(readonly limit: number) {
    super('api_keys_limit_reached');
    this.name = 'ApiKeysLimitReachedError';
  }
}

export class ApiKeyNotFoundError extends Error {
  constructor(readonly keyId: string) {
    super('api_key_not_found');
    this.name = 'ApiKeyNotFoundError';
  }
}

/** A presented API key is malformed, unknown, revoked or has a wrong secret. */
export class ApiKeyInvalidError extends Error {
  constructor() {
    super('api_key_invalid');
    this.name = 'ApiKeyInvalidError';
  }
}
