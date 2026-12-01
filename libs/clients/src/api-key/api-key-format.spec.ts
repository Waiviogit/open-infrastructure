import {
  API_KEY_PREFIX,
  apiKeyPreview,
  generateApiKey,
  hashApiKeySecret,
  isApiKeyId,
  isApiKeySecretValid,
  looksLikeApiKey,
  parseApiKey,
} from './api-key-format';

describe('api key format', () => {
  it('generates a key that parses back to its id and secret', () => {
    const generated = generateApiKey();

    expect(generated.key.startsWith(API_KEY_PREFIX)).toBe(true);
    expect(parseApiKey(generated.key)).toEqual({
      keyId: generated.keyId,
      secret: generated.secret,
    });
    expect(generated.secretHash).toBe(hashApiKeySecret(generated.secret));
    expect(generated.secretHint).toBe(generated.secret.slice(-4));
    expect(generated.key.endsWith(generated.secretHint)).toBe(true);
  });

  it('generates distinct keys', () => {
    expect(generateApiKey().key).not.toBe(generateApiKey().key);
  });

  it.each([
    ['empty', ''],
    ['wrong prefix', `odl_sk_${'a'.repeat(12)}_${'b'.repeat(64)}`],
    ['short id', `${API_KEY_PREFIX}${'a'.repeat(11)}_${'b'.repeat(64)}`],
    ['short secret', `${API_KEY_PREFIX}${'a'.repeat(12)}_${'b'.repeat(63)}`],
    ['upper-case hex', `${API_KEY_PREFIX}${'A'.repeat(12)}_${'b'.repeat(64)}`],
    ['trailing data', `${API_KEY_PREFIX}${'a'.repeat(12)}_${'b'.repeat(64)}x`],
  ])('rejects a malformed key (%s)', (_label, value) => {
    expect(parseApiKey(value)).toBeNull();
  });

  it('accepts surrounding whitespace', () => {
    const { key, keyId } = generateApiKey();
    expect(parseApiKey(`  ${key} `)?.keyId).toBe(keyId);
  });

  it('validates the secret against the stored hash', () => {
    const { secret, secretHash } = generateApiKey();

    expect(isApiKeySecretValid(secret, secretHash)).toBe(true);
    expect(isApiKeySecretValid('c'.repeat(64), secretHash)).toBe(false);
    expect(isApiKeySecretValid(secret, 'not-hex')).toBe(false);
  });

  it('recognizes the prefix and the key id', () => {
    const { key, keyId } = generateApiKey();

    expect(looksLikeApiKey(key)).toBe(true);
    expect(looksLikeApiKey('eyJhbGciOi')).toBe(false);
    expect(isApiKeyId(keyId)).toBe(true);
    expect(isApiKeyId('xyz')).toBe(false);
    expect(apiKeyPreview(keyId, '65qa')).toBe(`${API_KEY_PREFIX}${keyId}…65qa`);
  });
});
