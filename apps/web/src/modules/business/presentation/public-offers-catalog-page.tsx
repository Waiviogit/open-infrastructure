import { getRequestLocale } from '@/i18n/runtime/get-request-locale';
import { getRequestUser } from '@/shared/infrastructure/auth/get-request-user.server';

import { OBL_LIST_PAGE_SIZE } from '../domain/obl-pagination.types';
import { parsePublicOffersPageState } from '../domain/public-offers-url';
import { searchSignedOfferObjects } from '../infrastructure/clients/signed-offer-objects.server';
import { PublicOffersListClient } from './components/public-offers-list-client';

export type PublicOffersCatalogPageProps = {
  kind: 'offer' | 'request';
  searchParams: Record<string, string | string[] | undefined>;
};

/** Market Offers / Requests: offer pages from Discover, filtered by text and author. */
export async function PublicOffersCatalogPage({ kind, searchParams }: PublicOffersCatalogPageProps) {
  const filters = parsePublicOffersPageState(searchParams);
  const [locale, viewer] = await Promise.all([getRequestLocale(), getRequestUser()]);
  const page = await searchSignedOfferObjects({
    kind,
    creator: filters.author || undefined,
    q: filters.q || undefined,
    limit: OBL_LIST_PAGE_SIZE,
    locale,
    viewer: viewer?.username ?? null,
  });
  return (
    <PublicOffersListClient
      initialPage={page ?? { items: [], cursor: null, hasMore: false }}
      loadFailed={page === null}
      kind={kind}
      filters={filters}
      viewerUsername={viewer?.username ?? null}
    />
  );
}
