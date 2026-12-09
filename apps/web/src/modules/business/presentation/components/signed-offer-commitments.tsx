'use client';

import Link from 'next/link';

import { useI18n } from '@/i18n/providers/i18n-provider';

import { parseOfferCommercialSummary } from '../../domain/offer-commercial-summary';
import { businessRoutes } from '../../domain/routes';
import type { OblOfferApiRow } from '../../infrastructure/clients/obl-offers.server';
import { BUSINESS_BREAK_TEXT, BUSINESS_FOCUS_RING, businessCardClass } from '../ui/classes';
import { BusinessDisclosure } from './business-disclosure';
import { useOfferPriceLabel } from './offer-card';
import { OfferSignPanel } from './offer-sign-panel';
import { OfferTermsSummary } from './offer-terms-summary';
import { StateBadge } from './state-badge';

/** Latest version of an OBL offer linked to a wrapper page, with the viewer's contract flag. */
export type SignedOfferCommitment = Omit<OblOfferApiRow, 'object_id'> & {
  viewer_signed: boolean;
};

export type SignedOfferCommitmentsProps = {
  commitments: readonly SignedOfferCommitment[];
  viewer: string | null;
};

function versionHref(offer: SignedOfferCommitment, version: number): string {
  return offer.kind === 'offer'
    ? businessRoutes.publicOffer(offer.offer_id, version)
    : businessRoutes.publicRequest(offer.offer_id, version);
}

function CommitmentCard({
  offer,
  viewer,
}: {
  offer: SignedOfferCommitment;
  viewer: string | null;
}) {
  const { t } = useI18n();
  const priceLabel = useOfferPriceLabel();
  const isActive = offer.status === 'active';
  const earlierVersions = Array.from({ length: offer.version - 1 }, (_, i) => offer.version - 1 - i);

  return (
    <li className="flex min-w-0 flex-col gap-card-padding">
      <header className={businessCardClass()}>
        <div className="flex flex-wrap items-center gap-2 text-caption text-fg-secondary">
          <span>{t(`business_kind_label_${offer.kind}`)}</span>
          <span aria-hidden>·</span>
          <Link
            href={versionHref(offer, offer.version)}
            className={`rounded-btn text-link hover:underline ${BUSINESS_FOCUS_RING}`}
            suppressHydrationWarning
          >
            {t('business_version_short', { version: offer.version })}
          </Link>
          <StateBadge variant={isActive ? 'active' : 'retired'} />
        </div>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
          <h3
            className={`text-body font-weight-strong text-heading ${BUSINESS_BREAK_TEXT}`}
          >
            {offer.name}
          </h3>
          <p className="text-body font-weight-strong tabular-nums text-heading">
            {priceLabel(parseOfferCommercialSummary(offer.terms))}
          </p>
        </div>
        {earlierVersions.length > 0 ? (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-caption text-fg-secondary">
            <span>{t('object_signed_offer_earlier_versions')}</span>
            {earlierVersions.map((version) => (
              <Link
                key={version}
                href={versionHref(offer, version)}
                className={`rounded-btn text-link hover:underline ${BUSINESS_FOCUS_RING}`}
                suppressHydrationWarning
              >
                {t('business_version_short', { version })}
              </Link>
            ))}
          </p>
        ) : null}
      </header>

      <OfferTermsSummary
        terms={offer.terms}
        disputeRule={offer.dispute_rule}
        arbiter={offer.arbiter}
        serviceRef={offer.service_ref}
        legalRef={offer.legal_ref}
      />
      {offer.legal_ref ? <BusinessDisclosure variant="legal_ref_warning" /> : null}
      <OfferSignPanel offer={offer} viewer={viewer} alreadySigned={offer.viewer_signed} />
    </li>
  );
}

/**
 * Commitments section of a signed offer / request page: every linked OBL offer (latest
 * version) with its terms, version links and sign panel.
 * @see docs/spec/obl/offer-objects.md
 */
export function SignedOfferCommitments({ commitments, viewer }: SignedOfferCommitmentsProps) {
  const { t } = useI18n();

  return (
    <section aria-labelledby="signed-offer-commitments" className="flex min-w-0 flex-col gap-card-padding">
      <h2
        id="signed-offer-commitments"
        className="text-section font-display font-weight-display leading-display text-heading"
      >
        {t('object_signed_offer_commitments_title')}
      </h2>
      {commitments.length === 0 ? (
        <p className={businessCardClass({ className: 'text-body-sm text-fg' })}>
          {t('object_signed_offer_commitments_empty')}
        </p>
      ) : (
        <ul className="flex list-none flex-col gap-section-y-sm p-0">
          {commitments.map((offer) => (
            <CommitmentCard key={offer.offer_id} offer={offer} viewer={viewer} />
          ))}
        </ul>
      )}
    </section>
  );
}
