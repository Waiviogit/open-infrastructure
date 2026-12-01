import { apiKeysPath, mapApiKeyError } from './api-keys-api';

describe('api keys api', () => {
  it('builds auth-api paths', () => {
    expect(apiKeysPath()).toBe('/api-keys');
    expect(apiKeysPath('a1b2c3d4e5f6')).toBe('/api-keys/a1b2c3d4e5f6');
  });

  it.each([
    [{ code: 'network' as const }, 'network'],
    [{ code: 'unauthorized' as const }, 'unauthorized'],
    [{ code: 'http_error' as const, status: 401 }, 'unauthorized'],
    [{ code: 'http_error' as const, status: 404 }, 'not_found'],
    [{ code: 'http_error' as const, status: 409, apiCode: 'API_KEYS_LIMIT_REACHED' }, 'limit_reached'],
    [{ code: 'http_error' as const, status: 409 }, 'http_error'],
    [{ code: 'http_error' as const, status: 400 }, 'invalid'],
    [{ code: 'http_error' as const, status: 500 }, 'http_error'],
  ])('maps %o to %s', (error, expected) => {
    expect(mapApiKeyError(error)).toEqual({ code: expected });
  });
});
