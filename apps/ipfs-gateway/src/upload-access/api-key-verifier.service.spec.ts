import {
  hashApiKeySecret,
  type RedisClientFactory,
} from '@opden-data-layer/clients';
import { sharedRedisKey } from '@opden-data-layer/core';

import { ApiKeyVerifierService } from './api-key-verifier.service';
import type { AuthApiKeysClient } from './auth-api-keys.client';
import { ApiKeyInvalidError } from './upload-caller';

const KEY_ID = 'a1b2c3d4e5f6';
const SECRET = 'ab'.repeat(32);
const API_KEY = `opin_sk_${KEY_ID}_${SECRET}`;
const CACHE_KEY = sharedRedisKey.ipfsGatewayApiKey(KEY_ID);

function setup(cached: string | null = null) {
  const store = new Map<string, string>(cached ? [[CACHE_KEY, cached]] : []);
  const client = {
    get: jest.fn(async (key: string) => store.get(key) ?? null),
    set: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
  };
  const redis = { getClient: () => client } as unknown as RedisClientFactory;
  const authVerify = jest
    .fn()
    .mockResolvedValue({ account: 'alice', keyId: KEY_ID });
  const service = new ApiKeyVerifierService(
    { verify: authVerify } as unknown as AuthApiKeysClient,
    redis,
  );
  return { service, client, authVerify };
}

describe('ApiKeyVerifierService', () => {
  it('asks auth-api once, then answers from the cache with the 60 s TTL', async () => {
    const { service, client, authVerify } = setup();

    await expect(service.verify(API_KEY)).resolves.toEqual({
      account: 'alice',
      keyId: KEY_ID,
    });
    await expect(service.verify(API_KEY)).resolves.toEqual({
      account: 'alice',
      keyId: KEY_ID,
    });

    expect(authVerify).toHaveBeenCalledTimes(1);
    expect(client.set).toHaveBeenCalledWith(CACHE_KEY, expect.any(String), 60);
    expect(JSON.parse(client.set.mock.calls[0][1] as string)).toEqual({
      account: 'alice',
      keyId: KEY_ID,
      secretHash: hashApiKeySecret(SECRET),
    });
  });

  it('rejects a cached key id presented with another secret, without asking auth-api', async () => {
    const cached = JSON.stringify({
      account: 'alice',
      keyId: KEY_ID,
      secretHash: hashApiKeySecret(SECRET),
    });
    const { service, authVerify } = setup(cached);

    await expect(
      service.verify(`opin_sk_${KEY_ID}_${'cd'.repeat(32)}`),
    ).rejects.toBeInstanceOf(ApiKeyInvalidError);
    expect(authVerify).not.toHaveBeenCalled();
  });

  it('rejects a malformed key without asking auth-api', async () => {
    const { service, authVerify } = setup();

    await expect(service.verify('opin_sk_short')).rejects.toBeInstanceOf(
      ApiKeyInvalidError,
    );
    expect(authVerify).not.toHaveBeenCalled();
  });

  it('does not cache an invalid key, so a wrong secret cannot block the owner', async () => {
    const { service, client, authVerify } = setup();
    authVerify.mockResolvedValueOnce(null);

    await expect(service.verify(API_KEY)).rejects.toBeInstanceOf(
      ApiKeyInvalidError,
    );
    expect(client.set).not.toHaveBeenCalled();
    await expect(service.verify(API_KEY)).resolves.toEqual({
      account: 'alice',
      keyId: KEY_ID,
    });
  });

  it('falls back to auth-api when Redis fails', async () => {
    const { service, client, authVerify } = setup();
    client.get.mockRejectedValue(new Error('redis down'));
    client.set.mockRejectedValue(new Error('redis down'));

    await expect(service.verify(API_KEY)).resolves.toEqual({
      account: 'alice',
      keyId: KEY_ID,
    });
    expect(authVerify).toHaveBeenCalledTimes(1);
  });
});
