'use client';

import Link from 'next/link';
import { useMemo } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { ChevronLeftIcon } from '@/icons';
import { UserAvatar } from '@/shared/presentation';

import { parseOfferCommercialSummary } from '../../domain/offer-commercial-summary';
import { businessRoutes } from '../../domain/routes';
import type { OblOfferApiRow } from '../../infrastructure/clients/obl-offers.server';
import { BUSINESS_BREAK_TEXT, BUSINESS_FOCUS_RING, businessCardClass } from '../ui/classes';
import { BusinessDisclosure } from './business-disclosure';
import { useOfferPriceLabel } from './offer-card';
import { OfferSignPanel } from './offer-sign-panel';
import { OfferTermsSummary } from './offer-terms-summary';
import { StateBadge } from './state-badge';

const AUTHOR_AVATAR_SIZE = 32;

export type PublicOfferPageClientProps = {
  offer: OblOfferApiRow;
  viewer: string | null;
  alreadySigned?: boolean;
};

export function PublicOfferPageClient({
  offer,
  viewer,
  alreadySigned = false,
}: PublicOfferPageClientProps) {
  const { t } = useI18n();
  const priceLabel = useOfferPriceLabel();

  const commercial = useMemo(
    () => parseOfferCommercialSummary(offer.terms),
    [offer.terms],
  );
  const isActive = offer.status === 'active';

  const catalogHref =
    offer.kind === 'offer'
      ? businessRoutes.discoverOffers
      : businessRoutes.discoverRequests;

  return (
    <div className="mx-auto w-full max-w-container-page px-gutter py-section-y-sm sm:px-gutter-sm">
      <Link
        href={catalogHref}
        className={`mb-card-padding inline-flex min-h-9 items-center gap-1 rounded-btn text-body-sm text-link hover:underline ${BUSINESS_FOCUS_RING}`}
        suppressHydrationWarning
      >
        <ChevronLeftIcon size={16} className="rtl:rotate-180" />
        {t('business_back_to_market')}
      </Link>

      <div className="grid items-start gap-card-padding lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]">
        <div className="flex min-w-0 flex-col gap-card-padding">
          <header className={businessCardClass()}>
            <div className="flex flex-wrap items-center gap-2 text-caption text-fg-secondary">
              <span>{t(`business_kind_label_${offer.kind}`)}</span>
              <span aria-hidden>·</span>
              <span>
                {t('business_version_short', { version: offer.version })}
              </span>
              <StateBadge variant={isActive ? 'active' : 'retired'} />
            </div>
            <h1
              className={`mt-2 text-section font-display font-weight-display leading-display text-heading ${BUSINESS_BREAK_TEXT}`}
            >
              {offer.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <Link
                href={`/@${encodeURIComponent(offer.author)}`}
                className={`inline-flex min-w-0 items-center gap-2 rounded-btn text-body-sm text-fg hover:underline ${BUSINESS_FOCUS_RING}`}
                suppressHydrationWarning
              >
                <UserAvatar username={offer.author} size={AUTHOR_AVATAR_SIZE} />
                <span className={BUSINESS_BREAK_TEXT}>@{offer.author}</span>
              </Link>
              <p className="text-body font-weight-strong tabular-nums text-heading">
                {priceLabel(commercial)}
              </p>
            </div>
            {offer.object_id ? (
              <Link
                href={`/object/${encodeURIComponent(offer.object_id)}`}
                className={`mt-3 inline-flex min-h-9 items-center rounded-btn text-body-sm text-link hover:underline ${BUSINESS_FOCUS_RING}`}
                suppressHydrationWarning
              >
                {t('business_offer_open_page')}
              </Link>
            ) : null}
            {offer.description ? (
              <p
                className={`mt-card-padding whitespace-pre-wrap text-body text-fg ${BUSINESS_BREAK_TEXT}`}
              >
                {offer.description}
              </p>
            ) : null}
            {offer.tags.length > 0 ? (
              <ul
                className="mt-3 flex flex-wrap gap-1.5"
                aria-label={t('business_field_tags')}
              >
                {offer.tags.map((tag) => (
                  <li
                    key={tag}
                    className="max-w-full truncate rounded-pill bg-surface-control px-2 py-0.5 text-caption text-fg"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            ) : null}
          </header>

          <OfferTermsSummary
            terms={offer.terms}
            disputeRule={offer.dispute_rule}
            arbiter={offer.arbiter}
            serviceRef={offer.service_ref}
            legalRef={offer.legal_ref}
          />
          {offer.legal_ref ? (
            <BusinessDisclosure variant="legal_ref_warning" />
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-card-padding lg:sticky lg:top-[calc(var(--shell-header-height)+var(--spacing-card))]">
          <OfferSignPanel offer={offer} viewer={viewer} alreadySigned={alreadySigned} />
        </aside>
      </div>
    </div>
  );
}
