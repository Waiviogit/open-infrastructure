import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { generateApiKey, type RedisClientFactory } from '@opden-data-layer/clients';
import type { Request } from 'express';

import { redisKey } from '../constants/redis-keys';
import type { ApiKeysRepository } from '../repositories/api-keys.repository';
import { ApiKeyInvalidError } from './caller-identity';
import { CallerIdentityService } from './caller-identity.service';

const INTERNAL_KEY = 'i'.repeat(40);
const JWT_SECRET = 'caller-identity-spec-secret';

function request(headers: Record<string, string>, ip = '203.0.113.7'): Request {
  return { headers, ip } as unknown as Request;
}

function setup(options: { internalKey?: string } = { internalKey: INTERNAL_KEY }) {
  const generated = generateApiKey();
  const store = new Map<string, string>();
  const redisClient = {
    get: jest.fn(async (key: string) => store.get(key) ?? null),
    set: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
  };
  const repo = {
    findActiveByKeyId: jest.fn(async (keyId: string) =>
      keyId === generated.keyId
        ? { key_id: keyId, account: 'alice', secret_hash: generated.secretHash }
        : null,
    ),
  };
  const config = {
    get: (key: string) => (key === 'rateLimit.internalApiKey' ? options.internalKey : undefined),
  } as unknown as ConfigService;
  const jwt = new JwtService({ secret: JWT_SECRET });
  const service = new CallerIdentityService(
    config,
    jwt,
    repo as unknown as ApiKeysRepository,
    { getClient: () => redisClient } as unknown as RedisClientFactory,
  );
  return { service, generated, repo, redisClient, store, jwt };
}

describe('CallerIdentityService', () => {
  it('recognizes the internal key in X-API-Key', async () => {
    const { service } = setup();

    await expect(service.identify(request({ 'x-api-key': INTERNAL_KEY }))).resolves.toEqual({
      kind: 'internal',
    });
  });

  it('does not treat any key as internal when INTERNAL_API_KEY is unset', async () => {
    const { service } = setup({});

    await expect(
      service.identify(request({ 'x-api-key': INTERNAL_KEY })),
    ).rejects.toBeInstanceOf(ApiKeyInvalidError);
  });

  it('identifies the account of an API key in X-API-Key and caches the lookup', async () => {
    const { service, generated, repo, store } = setup();

    const first = await service.identify(request({ 'x-api-key': generated.key }));
    const second = await service.identify(request({ 'x-api-key': generated.key }));

    expect(first).toEqual({
      kind: 'account',
      account: 'alice',
      via: 'api-key',
      keyId: generated.keyId,
    });
    expect(second).toEqual(first);
    expect(repo.findActiveByKeyId).toHaveBeenCalledTimes(1);
    expect(store.has(redisKey.apiKey(generated.keyId))).toBe(true);
  });

  it('accepts an API key sent as Authorization: Bearer', async () => {
    const { service, generated } = setup();

    await expect(
      service.identify(request({ authorization: `Bearer ${generated.key}` })),
    ).resolves.toMatchObject({ kind: 'account', account: 'alice', via: 'api-key' });
  });

  it('rejects a key with a wrong secret', async () => {
    const { service, generated } = setup();
    const forged = `opin_sk_${generated.keyId}_${'0'.repeat(64)}`;

    await expect(service.identify(request({ 'x-api-key': forged }))).rejects.toBeInstanceOf(
      ApiKeyInvalidError,
    );
  });

  it('rejects an unknown or revoked key and caches the miss', async () => {
    const { service, repo } = setup();
    const unknown = generateApiKey().key;

    await expect(service.identify(request({ 'x-api-key': unknown }))).rejects.toBeInstanceOf(
      ApiKeyInvalidError,
    );
    await expect(service.identify(request({ 'x-api-key': unknown }))).rejects.toBeInstanceOf(
      ApiKeyInvalidError,
    );
    expect(repo.findActiveByKeyId).toHaveBeenCalledTimes(1);
  });

  it('rejects a malformed value in X-API-Key', async () => {
    const { service } = setup();

    await expect(
      service.identify(request({ 'x-api-key': 'not-a-key' })),
    ).rejects.toBeInstanceOf(ApiKeyInvalidError);
  });

  it('counts the caller as anonymous when the key cannot be looked up', async () => {
    const { service, generated, repo } = setup();
    repo.findActiveByKeyId.mockRejectedValue(new Error('db down'));

    await expect(
      service.identify(request({ 'x-api-key': generated.key })),
    ).resolves.toMatchObject({ kind: 'anonymous' });
  });

  it('identifies the account of a valid access JWT (normalized)', async () => {
    const { service, jwt } = setup();
    const token = jwt.sign({ sub: 'Bob', typ: 'access' });

    await expect(
      service.identify(request({ authorization: `Bearer ${token}` })),
    ).resolves.toEqual({ kind: 'account', account: 'bob', via: 'jwt' });
  });

  it('treats a refresh or invalid JWT as anonymous', async () => {
    const { service, jwt } = setup();
    const refresh = jwt.sign({ sub: 'bob', typ: 'refresh', jti: 'x' });

    await expect(
      service.identify(request({ authorization: `Bearer ${refresh}` })),
    ).resolves.toMatchObject({ kind: 'anonymous' });
    await expect(
      service.identify(request({ authorization: 'Bearer garbage' })),
    ).resolves.toMatchObject({ kind: 'anonymous' });
  });

  it('counts IPv6 callers of one /64 as the same anonymous subject', async () => {
    const { service } = setup();

    const a = await service.identify(request({}, '2001:db8:1:2::a'));
    const b = await service.identify(request({}, '2001:db8:1:2:ffff::b'));
    const other = await service.identify(request({}, '2001:db8:1:3::a'));

    expect(a).toEqual(b);
    expect(a).not.toEqual(other);
    expect(a).toMatchObject({ kind: 'anonymous' });
  });
});
