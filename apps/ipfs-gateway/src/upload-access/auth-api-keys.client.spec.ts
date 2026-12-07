import type { ConfigService } from '@nestjs/config';
import type { ExternalApiAlerts } from '@opden-data-layer/clients';

import { AuthApiKeysClient } from './auth-api-keys.client';
import { ApiKeyCheckUnavailableError } from './upload-caller';

const INTERNAL_KEY = 'i'.repeat(40);
const API_KEY = `opin_sk_a1b2c3d4e5f6_${'ab'.repeat(32)}`;

/** `internalKey: undefined` = no internal key configured. */
function setup(
  { internalKey }: { internalKey?: string } = { internalKey: INTERNAL_KEY },
) {
  const values: Record<string, string | undefined> = {
    'authApi.url': 'http://auth-api:7100',
    'rateLimit.internalApiKey': internalKey,
  };
  const config = {
    get: (key: string) => values[key],
    getOrThrow: (key: string) => values[key],
  } as unknown as ConfigService;
  const alerts: jest.Mocked<ExternalApiAlerts> = {
    credentialRejected: jest.fn(),
    rateLimited: jest.fn(),
  };
  return { client: new AuthApiKeysClient(config, alerts), alerts };
}

function respond(status: number, body: unknown): void {
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

describe('AuthApiKeysClient', () => {
  afterEach(() => jest.restoreAllMocks());

  it('posts the key with the internal service key and returns the owner', async () => {
    respond(200, { valid: true, account: 'alice', keyId: 'a1b2c3d4e5f6' });
    const { client } = setup();

    await expect(client.verify(API_KEY)).resolves.toEqual({
      account: 'alice',
      keyId: 'a1b2c3d4e5f6',
    });
    const [url, init] = (globalThis.fetch as jest.Mock).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe('http://auth-api:7100/auth/v1/internal/api-keys/verify');
    expect(init.headers).toMatchObject({ 'x-api-key': INTERNAL_KEY });
    expect(JSON.parse(init.body as string)).toEqual({ key: API_KEY });
  });

  it('returns null for an invalid key', async () => {
    respond(200, { valid: false });

    await expect(setup().client.verify(API_KEY)).resolves.toBeNull();
  });

  it('reports our rejected service key and fails as unavailable', async () => {
    respond(401, { message: 'Invalid service key' });
    const { client, alerts } = setup();

    await expect(client.verify(API_KEY)).rejects.toBeInstanceOf(
      ApiKeyCheckUnavailableError,
    );
    expect(alerts.credentialRejected).toHaveBeenCalledWith(
      expect.objectContaining({
        api: 'auth-api',
        status: 401,
        credential: 'INTERNAL_API_KEY',
      }),
    );
  });

  it('fails as unavailable when auth-api is down or answers garbage', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const { client } = setup();
    await expect(client.verify(API_KEY)).rejects.toBeInstanceOf(
      ApiKeyCheckUnavailableError,
    );

    respond(200, { valid: true });
    await expect(client.verify(API_KEY)).rejects.toBeInstanceOf(
      ApiKeyCheckUnavailableError,
    );
  });

  it('does not call auth-api without an internal key', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');

    await expect(setup({}).client.verify(API_KEY)).rejects.toBeInstanceOf(
      ApiKeyCheckUnavailableError,
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
