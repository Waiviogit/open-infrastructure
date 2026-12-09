import 'server-only';

import { OBJECT_TYPES } from '@opden-data-layer/core/object-type-registry';

import {
  discoverObjectsPageSchema,
  type DiscoverObjectsPage,
} from '@/modules/discover/domain/discover-response.schema';
import { queryApiFetch } from '@/modules/user-profile/infrastructure/clients/query-api.client';
import { queryApiCacheTags } from '@/shared/infrastructure/query/query-api-cache-tags';

const DISCOVER_OBJECTS_PATH = '/query/v1/discover/objects';

export type SignedOfferObjectsQuery = {
  kind: 'offer' | 'request';
  q?: string;
  /** Hive account that created the offer pages. */
  creator?: string;
  cursor?: string | null;
  limit: number;
  locale: string;
  viewer?: string | null;
};

export function signedOfferObjectType(kind: 'offer' | 'request'): string {
  return kind === 'offer' ? OBJECT_TYPES.SIGNED_OFFER : OBJECT_TYPES.SIGNED_REQUEST;
}

/**
 * Market catalog: offer pages (`signed_offer` / `signed_request` objects) from Discover, newest
 * first. The viewer and locale go into the request headers, so they are part of the cache key;
 * every OBL broadcast clears the kind's tag (`revalidateOblAfterBroadcast`).
 * @see docs/spec/obl/offer-objects.md
 */
export async function searchSignedOfferObjects(
  query: SignedOfferObjectsQuery,
): Promise<DiscoverObjectsPage | null> {
  const sp = new URLSearchParams();
  sp.set('object_type', signedOfferObjectType(query.kind));
  sp.set('sort', 'newest');
  sp.set('limit', String(query.limit));
  const q = query.q?.trim();
  if (q) {
    sp.set('q', q);
  }
  const creator = query.creator?.trim().toLowerCase();
  if (creator) {
    sp.set('creator', creator);
  }
  const cursor = query.cursor?.trim();
  if (cursor) {
    sp.set('cursor', cursor);
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': query.locale,
    'X-Locale': query.locale,
  };
  const viewer = query.viewer?.trim();
  if (viewer) {
    headers['X-Viewer'] = viewer;
  }

  const raw = await queryApiFetch<unknown>(`${DISCOVER_OBJECTS_PATH}?${sp.toString()}`, {
    headers,
    cacheTags: [queryApiCacheTags.oblMarket(query.kind)],
  });
  if (raw == null) {
    return null;
  }
  const parsed = discoverObjectsPageSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
