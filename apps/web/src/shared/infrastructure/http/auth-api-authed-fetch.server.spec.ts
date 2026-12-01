/** @jest-environment node */

jest.mock('server-only', () => ({}));

jest.mock('next/headers', () => ({
  cookies: jest.fn(),
}));

import { cookies } from 'next/headers';

import { authApiAuthedFetch } from './auth-api-authed-fetch.server';

describe('authApiAuthedFetch', () => {
  const originalFetch = global.fetch;
  const originalBase = process.env.AUTH_API_BASE_URL;

  beforeEach(() => {
    process.env.AUTH_API_BASE_URL = 'http://auth-api.test/';
    (cookies as jest.Mock).mockResolvedValue({ get: () => ({ value: 'tok' }) });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.AUTH_API_BASE_URL = originalBase;
  });

  it('calls auth-api under /auth/v1 with the bearer token', async () => {
    global.fetch = jest.fn().mockResolvedValue(Response.json({ items: [] }));

    const result = await authApiAuthedFetch('/api-keys');

    expect(result).toEqual({ ok: true, value: { items: [] } });
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://auth-api.test/auth/v1/api-keys');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok' });
    expect(init.headers).not.toHaveProperty('x-api-key');
  });

  it('passes the error code of a failed response', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(Response.json({ code: 'API_KEYS_LIMIT_REACHED' }, { status: 409 }));

    expect(await authApiAuthedFetch('/api-keys', { method: 'POST', body: '{}' })).toEqual({
      ok: false,
      error: { code: 'http_error', status: 409, apiCode: 'API_KEYS_LIMIT_REACHED' },
    });
  });
});
