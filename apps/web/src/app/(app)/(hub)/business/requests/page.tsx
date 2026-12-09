import type { Metadata } from 'next';
import { Suspense } from 'react';

import { getRequestLocale } from '@/i18n/runtime/get-request-locale';
import { loadMessages } from '@/i18n/runtime/load-messages';
import { PublicOffersCatalogPage } from '@/modules/business/presentation/public-offers-catalog-page';
import { BusinessPageSkeleton } from '@/modules/business/presentation/ui/business-page-skeleton';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const messages = await loadMessages(locale);
  return { title: messages.business_public_requests_title ?? 'Requests' };
}

/** Body streams behind the skeleton: `business/loading.tsx` is shared with the sibling tab. */
export default function BusinessDiscoverRequestsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<BusinessPageSkeleton />}>
      <BusinessDiscoverRequestsBody searchParams={searchParams} />
    </Suspense>
  );
}

async function BusinessDiscoverRequestsBody({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return <PublicOffersCatalogPage kind="request" searchParams={await searchParams} />;
}
