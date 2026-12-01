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
