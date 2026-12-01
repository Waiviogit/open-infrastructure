import type { NextRequest } from 'next/server';

import { proxyDiscoverViewerLocation } from '@/modules/discover/infrastructure/discover-viewer-location-proxy.server';

/** Approximate viewer location from the client IP (initial Discover map camera). */
export async function GET(request: NextRequest) {
  return proxyDiscoverViewerLocation(request);
}
