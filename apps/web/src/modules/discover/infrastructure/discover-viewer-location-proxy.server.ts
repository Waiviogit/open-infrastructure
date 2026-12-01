import 'server-only';

import { type NextRequest, NextResponse } from 'next/server';

import { env } from '@/config/env';
import { getClientIpForwardHeaders } from '@/shared/infrastructure/http/client-ip-forward-headers';
import { queryApiServiceHeaders } from '@/shared/infrastructure/http/query-api-service-headers.server';
import { safeFetch } from '@/shared/infrastructure/http/safe-fetch.server';

const HTTP_BAD_GATEWAY = 502;
/** The map falls back to the first objects when the lookup is slower than this. */
const VIEWER_LOCATION_UPSTREAM_TIMEOUT_MS = 3_000;
const PRIVATE_NO_STORE = 'private, no-store';

/**
 * BFF proxy for query-api `GET /discover/viewer-location`: forwards the client IP
 * (`X-Forwarded-For` verbatim) so query-api can look it up in GeoLite2-City.
 */
export async function proxyDiscoverViewerLocation(request: NextRequest): Promise<NextResponse> {
  const base = env.QUERY_API_URL.replace(/\/$/, '');
  const result = await safeFetch(`${base}/query/v1/discover/viewer-location`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...getClientIpForwardHeaders(request.headers),
      ...queryApiServiceHeaders(),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(VIEWER_LOCATION_UPSTREAM_TIMEOUT_MS),
  });
  if (!result.ok || !result.response.ok) {
    return NextResponse.json(
      { error: 'service_unavailable' },
      { status: HTTP_BAD_GATEWAY, headers: { 'Cache-Control': PRIVATE_NO_STORE } },
    );
  }
  const text = await result.response.text();
  return new NextResponse(text, {
    status: 200,
    headers: {
      'Content-Type': result.response.headers.get('content-type') ?? 'application/json',
      'Cache-Control': PRIVATE_NO_STORE,
    },
  });
}
