/** @jest-environment node */

jest.mock('server-only', () => ({}));

jest.mock('@/config/env', () => ({
  env: { QUERY_API_URL: 'http://query-api.test' },
}));

import { NextRequest } from 'next/server';

import { GET } from './route';

const LOCATION_BODY = {
  location: { latitude: 49.25, longitude: -123.1, accuracyRadiusKm: 20, countryCode: 'CA' },
};

function upstreamCall(): { url: string; headers: Headers } {
  const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
  return { url, headers: new Headers(init.headers) };
}

describe('GET /api/discover/viewer-location', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('forwards X-Forwarded-For verbatim and returns the location uncached', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      new Response(JSON.stringify(LOCATION_BODY), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const res = await GET(
      new NextRequest('http://localhost/api/discover/viewer-location', {
        headers: { 'x-forwarded-for': '6.6.6.6, 1.2.3.4' },
      }),
    );

    const upstream = upstreamCall();
    expect(upstream.url).toBe('http://query-api.test/query/v1/discover/viewer-location');
    expect(upstream.headers.get('x-forwarded-for')).toBe('6.6.6.6, 1.2.3.4');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    await expect(res.json()).resolves.toEqual(LOCATION_BODY);
  });

  it('answers 502 when query-api is unreachable', async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError('fetch failed'));

    const res = await GET(new NextRequest('http://localhost/api/discover/viewer-location'));

    expect(res.status).toBe(502);
  });

  it('answers 502 when query-api fails', async () => {
    global.fetch = jest.fn().mockResolvedValue(new Response('oops', { status: 500 }));

    const res = await GET(new NextRequest('http://localhost/api/discover/viewer-location'));

    expect(res.status).toBe(502);
  });
});
