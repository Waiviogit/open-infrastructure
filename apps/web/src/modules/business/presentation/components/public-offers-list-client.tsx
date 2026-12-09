'use client';

import Link from 'next/link';
import { useCallback, useTransition } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { BriefcaseIcon, HandHelpingIcon, StoreIcon } from '@/icons';
import { useLoginModal } from '@/modules/auth';
import type { DiscoverObjectsPage } from '@/modules/discover/domain/discover-response.schema';
import type { ProjectedObjectView } from '@/modules/feed/application/dto/object-fields';
import { ObjectCard } from '@/modules/feed/presentation';
import {
  useInfiniteScroll,
  useSyncedPaginatedList,
} from '@/shared/presentation';

import {
  buildPublicOffersHref,
  hasPublicOffersFilters,
  type PublicOffersPageState,
} from '../../domain/public-offers-url';
import { businessRoutes } from '../../domain/routes';
import { loadMoreSignedOfferObjectsAction } from '../../infrastructure/actions/load-more-obl.server';
import { BusinessPageShell } from '../layout/business-page-shell';
import { BusinessButton } from '../ui/business-button';
import { BusinessRailNav } from '../ui/business-context-rail';
import { BusinessGuestCard } from '../ui/business-guest-card';
import { BusinessEmptyState, BusinessErrorState } from '../ui/business-states';
import { businessButtonClass } from '../ui/classes';
import {
  CatalogActiveFilters,
  CatalogFilterForm,
  CatalogMobileFilters,
} from './public-offers-filters';

const RAIL_ICON_SIZE = 16;

export function PublicOffersListClient({
  initialPage,
  kind,
  filters,
  viewerUsername,
  loadFailed = false,
}: {
  /** Offer pages (`signed_offer` / `signed_request` objects) from Discover. */
  initialPage: DiscoverObjectsPage;
  kind: 'offer' | 'request';
  filters: PublicOffersPageState;
  /** Guests get the sign-in card and a create CTA that opens the login dialog. */
  viewerUsername: string | null;
  loadFailed?: boolean;
}) {
  const { t } = useI18n();
  const { openLogin } = useLoginModal();
  const [pending, startTransition] = useTransition();
  const { items, setItems, hasMore, setHasMore, cursor, setCursor } =
    useSyncedPaginatedList(initialPage);
  const signedIn = viewerUsername !== null;

  const hasFilters = hasPublicOffersFilters(filters);
  const tabQuery = {
    author: filters.author || undefined,
    q: filters.q || undefined,
  };

  const onLoadMore = useCallback(() => {
    if (!hasMore || pending || !cursor) {
      return;
    }
    startTransition(async () => {
      try {
        const next = await loadMoreSignedOfferObjectsAction({
          kind,
          cursor,
          author: filters.author || undefined,
          q: filters.q || undefined,
        });
        setItems((prev) => [...prev, ...next.items]);
        setCursor(next.cursor);
        setHasMore(next.hasMore);
      } catch {
        setHasMore(false);
      }
    });
  }, [
    cursor,
    filters.author,
    filters.q,
    hasMore,
    kind,
    pending,
    setCursor,
    setHasMore,
    setItems,
  ]);

  const { sentinelRef } = useInfiniteScroll({
    hasMore,
    isLoading: pending,
    onLoadMore,
  });

  const kindLabel =
    kind === 'offer'
      ? t('business_public_offers_title')
      : t('business_public_requests_title');
  const kindItems = [
    {
      id: 'offer',
      href: buildPublicOffersHref('offer', tabQuery),
      label: t('business_public_offers_title'),
      icon: <BriefcaseIcon size={RAIL_ICON_SIZE} />,
    },
    {
      id: 'request',
      href: buildPublicOffersHref('request', tabQuery),
      label: t('business_public_requests_title'),
      icon: <HandHelpingIcon size={RAIL_ICON_SIZE} />,
    },
  ];

  const createLabel =
    kind === 'offer'
      ? t('business_create_offer')
      : t('business_create_request');

  function body() {
    if (loadFailed) {
      return <BusinessErrorState />;
    }
    if (items.length === 0 && hasFilters) {
      return (
        <BusinessEmptyState
          title={t('business_catalog_no_matches_title')}
          description={
            kind === 'offer'
              ? t('business_public_offers_empty_filtered')
              : t('business_public_requests_empty_filtered')
          }
          action={
            <Link
              href={buildPublicOffersHref(kind)}
              className={businessButtonClass({ variant: 'secondary' })}
              suppressHydrationWarning
            >
              {t('business_public_filter_clear')}
            </Link>
          }
        />
      );
    }
    if (items.length === 0) {
      return (
        <BusinessEmptyState
          icon={<StoreIcon size={20} />}
          title={
            kind === 'offer'
              ? t('business_catalog_empty_offers_title')
              : t('business_catalog_empty_requests_title')
          }
          description={
            kind === 'offer'
              ? t('business_catalog_empty_offers_body')
              : t('business_catalog_empty_requests_body')
          }
          action={
            signedIn ? (
              <Link
                href={businessRoutes.manageNew(kind)}
                className={businessButtonClass({ variant: 'primary' })}
                suppressHydrationWarning
              >
                {createLabel}
              </Link>
            ) : (
              <BusinessButton variant="primary" onClick={openLogin}>
                {createLabel}
              </BusinessButton>
            )
          }
        />
      );
    }
    return (
      <>
        <ul className="flex flex-col gap-card-padding">
          {items.map((o) => (
            <ObjectCard
              key={o.object_id}
              object={o as unknown as ProjectedObjectView}
              layout="catalog"
              viewerUsername={viewerUsername}
              onRequireLogin={openLogin}
              hideType
            />
          ))}
        </ul>
        {hasMore ? (
          <>
            <div ref={sentinelRef} className="h-4" aria-hidden />
            <button
              type="button"
              className="sr-only"
              disabled={pending}
              onClick={onLoadMore}
            >
              {t('discover_show_more')}
            </button>
          </>
        ) : null}
      </>
    );
  }

  return (
    <BusinessPageShell
      title={t('app_section_nav_business')}
      subtitle={t('business_discover_subtitle')}
      railLabel={kindLabel}
      rail={
        <>
          <BusinessRailNav
            items={kindItems}
            activeId={kind}
            ariaLabel={t('business_catalog_kind_aria')}
          />
          <div className="hidden lg:block">
            <CatalogFilterForm kind={kind} filters={filters} />
          </div>
          {signedIn ? null : (
            <div className="hidden lg:block">
              <BusinessGuestCard layout="rail" />
            </div>
          )}
        </>
      }
      mobileControls={<CatalogMobileFilters kind={kind} filters={filters} />}
    >
      {signedIn ? null : (
        <div className="mb-card-padding lg:hidden">
          <BusinessGuestCard layout="inline" />
        </div>
      )}
      <CatalogActiveFilters kind={kind} filters={filters} />
      {body()}
    </BusinessPageShell>
  );
}
