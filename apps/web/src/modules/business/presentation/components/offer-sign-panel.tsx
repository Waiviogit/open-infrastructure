'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { useOblCustomJsonId } from '@/config/odl-network-provider';
import { useLoginModal } from '@/modules/auth';

import { buildSignContractOp } from '../../application/build-obl-ops';
import { deterministicContractId } from '../../domain/obl-ids';
import {
  buildMetadataFromSignValues,
  missingRequiredSignParams,
  parseOfferTerms,
} from '../../domain/offer-terms';
import { businessRoutes } from '../../domain/routes';
import type { OblOfferApiRow } from '../../infrastructure/clients/obl-offers.server';
import { BusinessButton } from '../ui/business-button';
import { BusinessField } from '../ui/business-field';
import { BusinessActionError } from '../ui/business-states';
import {
  BUSINESS_FIELD_CLASS,
  BUSINESS_FOCUS_RING,
  businessButtonClass,
  businessCardClass,
} from '../ui/classes';
import { BusinessDisclosure } from './business-disclosure';
import { ObjectBuilder } from './object-builder';
import { StateBadge } from './state-badge';
import { useOblBroadcast } from '../hooks/use-obl-broadcast';

/** The signable part of an offer row: one version of the commitment. */
export type SignableOblOffer = Pick<
  OblOfferApiRow,
  'offer_id' | 'version' | 'kind' | 'author' | 'status' | 'terms'
>;

export type OfferSignPanelProps = {
  offer: SignableOblOffer;
  viewer: string | null;
  /** The viewer already has a contract on this offer. */
  alreadySigned?: boolean;
};

/**
 * Sign panel of one offer version: guest prompt, the author's manage link, retired notice,
 * already-signed state, or the contract_sign form.
 */
export function OfferSignPanel({ offer, viewer, alreadySigned = false }: OfferSignPanelProps) {
  const { t } = useI18n();
  const { openLogin } = useLoginModal();
  const oblCustomJsonId = useOblCustomJsonId();
  const counterparty = offer.author;
  const { broadcast, phase, isBusy, error } = useOblBroadcast(viewer ?? '', counterparty);
  const [ack, setAck] = useState(false);
  const [metadata, setMetadata] = useState<Record<string, unknown>>({});
  const [metadataValid, setMetadataValid] = useState(true);
  const [signValues, setSignValues] = useState<Record<string, string>>({});

  const parsedTerms = useMemo(() => parseOfferTerms(offer.terms), [offer.terms]);
  const signParams = parsedTerms.signParams;
  const useGuidedForm = signParams.length > 0;

  // The resolve cache may still say "not signed" right after a confirmed sign.
  const signed = alreadySigned || phase === 'confirmed';
  const isAuthor = viewer === offer.author;
  const isActive = offer.status === 'active';
  const canSign = !signed && !isAuthor && isActive && viewer !== null;

  const missingRequired = useGuidedForm ? missingRequiredSignParams(signParams, signValues) : [];
  const canSubmitSign = ack && (useGuidedForm ? missingRequired.length === 0 : metadataValid);

  async function onSign() {
    if (!viewer || !ack) {
      return;
    }
    const provider = offer.kind === 'offer' ? offer.author : viewer;
    const client = offer.kind === 'offer' ? viewer : offer.author;

    const metadataPayload = useGuidedForm
      ? buildMetadataFromSignValues(signParams, signValues)
      : Object.keys(metadata).length > 0
        ? metadata
        : undefined;

    const op = buildSignContractOp({
      oblCustomJsonId,
      contractId: deterministicContractId(offer.offer_id, provider, client),
      offerId: offer.offer_id,
      offerVersion: offer.version,
      provider,
      client,
      signer: viewer,
      metadata: metadataPayload,
    });
    await broadcast([op]);
  }

  if (signed && viewer) {
    return (
      <div className={businessCardClass({ className: 'flex flex-col gap-3' })}>
        <p className="text-body-sm text-fg">{t('business_contract_already_signed')}</p>
        <Link
          href={businessRoutes.relationship(counterparty)}
          className={businessButtonClass({ variant: 'primary' })}
          suppressHydrationWarning
        >
          {t('business_view_relationship')}
        </Link>
      </div>
    );
  }
  if (isAuthor) {
    return (
      <div className={businessCardClass({ className: 'flex flex-col gap-3' })}>
        <p className="text-body-sm text-fg">{t('business_offer_is_yours')}</p>
        <Link
          href={businessRoutes.offerDetail(offer.offer_id)}
          className={businessButtonClass({ variant: 'secondary' })}
          suppressHydrationWarning
        >
          {t('business_manage_offer')}
        </Link>
      </div>
    );
  }
  if (!isActive) {
    return (
      <div className={businessCardClass()}>
        <p className="text-body-sm text-fg">{t('business_offer_retired_notice')}</p>
      </div>
    );
  }
  if (!viewer) {
    return (
      <div className={businessCardClass({ className: 'flex flex-col gap-3' })}>
        <h2 className="text-body font-weight-strong text-heading">
          {t('business_sign_guest_title')}
        </h2>
        <p className="text-body-sm text-fg">{t('business_sign_guest_body')}</p>
        <BusinessButton variant="primary" onClick={openLogin}>
          {t('business_sign_in_to_sign')}
        </BusinessButton>
      </div>
    );
  }
  if (!canSign) {
    return null;
  }
  return (
    <div className={businessCardClass({ className: 'flex flex-col gap-4' })}>
      <h2 className="text-body font-weight-strong text-heading">
        {t('business_sign_panel_title')}
      </h2>
      <BusinessDisclosure variant="ledger_start" />
      <BusinessDisclosure variant="auto_payments" />

      {useGuidedForm ? (
        <div className="flex flex-col gap-3">
          <p className="text-body-sm font-weight-label text-heading">
            {t('business_sign_params_title')}
          </p>
          {signParams.map((param) => (
            <BusinessField key={param.key} label={param.label} required={param.required}>
              <input
                type="text"
                value={signValues[param.key] ?? ''}
                onChange={(e) =>
                  setSignValues((prev) => ({
                    ...prev,
                    [param.key]: e.target.value,
                  }))
                }
                className={BUSINESS_FIELD_CLASS}
              />
            </BusinessField>
          ))}
          {missingRequired.length > 0 ? (
            <p className="text-caption text-fg-secondary">
              {t('business_sign_params_required_missing')}
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <BusinessDisclosure variant="sign_metadata_hint" />
          <ObjectBuilder
            value={{}}
            label={t('business_sign_metadata_label')}
            disabled={isBusy}
            onChange={(next, valid) => {
              setMetadata(next);
              setMetadataValid(valid);
            }}
          />
        </>
      )}

      <label className="flex items-start gap-2 text-body-sm text-fg">
        <input
          type="checkbox"
          checked={ack}
          onChange={(e) => setAck(e.target.checked)}
          className={`mt-0.5 size-4 shrink-0 accent-accent ${BUSINESS_FOCUS_RING}`}
        />
        {t('business_sign_ack')}
      </label>
      {phase === 'indexing' ? <StateBadge variant="indexing" /> : null}
      <BusinessActionError message={error} />
      <BusinessButton
        variant="primary"
        busy={isBusy}
        disabled={!canSubmitSign}
        onClick={() => void onSign()}
      >
        {t('business_sign_contract')}
      </BusinessButton>
    </div>
  );
}
