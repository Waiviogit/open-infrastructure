import type { Kysely } from 'kysely';
import {
  hashApiKeySecret,
  parseApiKey,
  type RedisClientFactory,
} from '@opden-data-layer/clients';
import { sharedRedisKey } from '@opden-data-layer/core';
import type { ApiKey, AuthDatabase } from '../../database';
import type { ApiKeysRepository } from '../../repositories/api-keys.repository';
import { API_KEYS_MAX_ACTIVE_PER_ACCOUNT } from './api-keys.constants';
import { ApiKeyNotFoundError, ApiKeysLimitReachedError } from './api-keys.errors';
import { ApiKeysService } from './api-keys.service';

const TRX = { trx: true };

function row(overrides: Partial<ApiKey> = {}): ApiKey {
  return {
    key_id: 'a1b2c3d4e5f6',
    account: 'alice',
    secret_hash: 'h',
    secret_hint: '65qa',
    label: 'site',
    created_at: new Date('2026-12-01T10:00:00.000Z'),
    revoked_at: null,
    ...overrides,
  };
}

function setup(activeCount = 0) {
  const keys = {
    lockAccount: jest.fn().mockResolvedValue(undefined),
    countActiveByAccount: jest.fn().mockResolvedValue(activeCount),
    listActiveByAccount: jest.fn().mockResolvedValue([row()]),
    insert: jest.fn().mockImplementation(async (values: Partial<ApiKey>) =>
      row({ ...values }),
    ),
    revoke: jest.fn().mockResolvedValue(true),
  };
  const del = jest.fn().mockResolvedValue(undefined);
  const redis = { getClient: () => ({ del }) } as unknown as RedisClientFactory;
  const db = {
    transaction: () => ({
      execute: (fn: (trx: unknown) => Promise<unknown>) => fn(TRX),
    }),
  } as unknown as Kysely<AuthDatabase>;
  const service = new ApiKeysService(
    db,
    keys as unknown as ApiKeysRepository,
    redis,
  );
  return { service, keys, del };
}

describe('ApiKeysService', () => {
  it('lists active keys without secrets, with the per-account maximum', async () => {
    const { service, keys } = setup();

    const result = await service.list('alice');

    expect(keys.listActiveByAccount).toHaveBeenCalledWith('alice');
    expect(result).toEqual({
      items: [
        {
          keyId: 'a1b2c3d4e5f6',
          preview: 'opin_sk_a1b2c3d4e5f6…65qa',
          label: 'site',
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      maxActive: API_KEYS_MAX_ACTIVE_PER_ACCOUNT,
    });
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('creates a key under a lock and stores only the secret hash', async () => {
    const { service, keys } = setup(API_KEYS_MAX_ACTIVE_PER_ACCOUNT - 1);

    const created = await service.create('alice', 'my bot');

    expect(keys.lockAccount).toHaveBeenCalledWith('alice', TRX);
    expect(keys.countActiveByAccount).toHaveBeenCalledWith('alice', TRX);
    const parsed = parseApiKey(created.key);
    expect(parsed?.keyId).toBe(created.keyId);
    const inserted = keys.insert.mock.calls[0][0] as ApiKey;
    expect(inserted).toEqual({
      key_id: created.keyId,
      account: 'alice',
      secret_hash: hashApiKeySecret(parsed?.secret ?? ''),
      secret_hint: parsed?.secret.slice(-4),
      label: 'my bot',
    });
    expect(created.preview).toBe(`opin_sk_${created.keyId}…${parsed?.secret.slice(-4)}`);
    expect(created.key.endsWith(created.preview.slice(-4))).toBe(true);
    expect(keys.insert.mock.calls[0][1]).toBe(TRX);
  });

  it('refuses to create a key past the active limit', async () => {
    const { service, keys } = setup(API_KEYS_MAX_ACTIVE_PER_ACCOUNT);

    await expect(service.create('alice', 'one more')).rejects.toBeInstanceOf(
      ApiKeysLimitReachedError,
    );
    expect(keys.insert).not.toHaveBeenCalled();
  });

  it('revokes an own key and drops the query-api cache entry', async () => {
    const { service, keys, del } = setup();

    await service.revoke('alice', 'a1b2c3d4e5f6');

    expect(keys.revoke).toHaveBeenCalledWith(
      'alice',
      'a1b2c3d4e5f6',
      expect.any(Date),
    );
    expect(del).toHaveBeenCalledWith(sharedRedisKey.queryApiApiKey('a1b2c3d4e5f6'));
  });

  it('reports a missing, foreign or already revoked key as not found', async () => {
    const { service, keys, del } = setup();
    keys.revoke.mockResolvedValue(false);

    await expect(service.revoke('bob', 'a1b2c3d4e5f6')).rejects.toBeInstanceOf(
      ApiKeyNotFoundError,
    );
    expect(del).not.toHaveBeenCalled();
  });

  it('still revokes when the cache entry cannot be dropped', async () => {
    const { service, del } = setup();
    del.mockRejectedValue(new Error('redis down'));

    await expect(service.revoke('alice', 'a1b2c3d4e5f6')).resolves.toBeUndefined();
  });
});
