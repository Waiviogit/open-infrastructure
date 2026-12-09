jest.mock('server-only', () => ({}));
jest.mock('@/config/env', () => ({
  env: {
    QUERY_API_URL: 'http://query-api:7000',
    SYSTEM_ALERTS_INGEST_TOKEN: 'secret-token',
  },
}));

import { reportRequestError } from './report-request-error.server';

describe('reportRequestError', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('relays the error to query-api with the token and throttles repeats', async () => {
    const fetchMock = jest.fn().mockResolvedValue(new Response(null, { status: 202 }));
    global.fetch = fetchMock;
    const error = Object.assign(new TypeError('x is undefined'), { digest: '42' });

    await reportRequestError({
      error,
      method: 'GET',
      routePath: '/objects/[id]',
      routeType: 'render',
    });
    await reportRequestError({
      error,
      method: 'GET',
      routePath: '/objects/[id]',
      routeType: 'render',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://query-api:7000/query/v1/internal/system-alerts');
    expect((init.headers as Record<string, string>)['x-system-alerts-token']).toBe(
      'secret-token',
    );
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body).toEqual(
      expect.objectContaining({
        title: 'Web render error /objects/[id]',
        routePath: '/objects/[id]',
        digest: '42',
      }),
    );
  });

  it('does not relay a malformed router state header (client input)', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;

    await reportRequestError({
      error: new Error('The router state header was sent but could not be parsed.'),
      method: 'POST',
      routePath: '/(public)/sign-in/page',
      routeType: 'render',
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never throws when query-api is unreachable', async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError('fetch failed'));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(
      reportRequestError({
        error: new Error('boom'),
        method: 'POST',
        routePath: '/api/other',
        routeType: 'route',
      }),
    ).resolves.toBeUndefined();
  });
});
