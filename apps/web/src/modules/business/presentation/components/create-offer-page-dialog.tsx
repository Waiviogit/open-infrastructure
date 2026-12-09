'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';

import { useOdlCustomJsonId } from '@/config/odl-network-provider';
import { useI18n } from '@/i18n/providers/i18n-provider';
import type { MessageKey } from '@/i18n/types';
import { generatePrefix } from '@/modules/object-create/domain/generate-object-id';
import { ModalShell } from '@/shared/presentation';

import { buildOfferPageOps } from '../../application/build-offer-page-ops';
import {
  OFFER_PAGE_ERROR_MESSAGE_KEYS,
  resolveOfferPageDraft,
  validateOfferPageDraft,
  type OfferPageDraft,
} from '../../domain/offer-page-draft';
import type { OblOfferApiRow } from '../../infrastructure/clients/obl-offers.server';
import { useOblBroadcast } from '../hooks/use-obl-broadcast';
import { BusinessButton } from '../ui/business-button';
import { BusinessActionError } from '../ui/business-states';
import { OfferPageFields } from './offer-editor/offer-page-fields';

export type CreateOfferPageDialogProps = {
  open: boolean;
  username: string;
  offer: OblOfferApiRow;
  onClose: () => void;
};

/**
 * Manage: give a published offer without a page its signed offer / request page — a new one,
 * or one of the author's pages. ODL ops only; the offer itself does not change.
 */
export function CreateOfferPageDialog({ open, username, offer, onClose }: CreateOfferPageDialogProps) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const titleId = useId();
  const odlCustomJsonId = useOdlCustomJsonId();
  const { broadcast, isBusy, error } = useOblBroadcast(username, undefined, {
    offerId: offer.offer_id,
  });
  const [objectIdPrefix] = useState(generatePrefix);
  const basics = { name: offer.name, description: offer.description ?? '', tags: offer.tags };
  const [page, setPage] = useState<OfferPageDraft>(() => resolveOfferPageDraft(basics));
  const [localError, setLocalError] = useState<MessageKey | null>(null);

  async function onCreate() {
    setLocalError(null);
    const errors = validateOfferPageDraft(page);
    if (errors.length > 0) {
      setLocalError(OFFER_PAGE_ERROR_MESSAGE_KEYS[errors[0]]);
      return;
    }
    let built;
    try {
      built = buildOfferPageOps({
        page,
        kind: offer.kind,
        offerId: offer.offer_id,
        author: username,
        odlCustomJsonId,
        language: locale,
        objectIdPrefix,
      });
    } catch {
      setLocalError('business_offer_page_error_build');
      return;
    }
    const txId = await broadcast(built.ops);
    if (txId && built.objectId) {
      router.push(`/object/${encodeURIComponent(built.objectId)}`);
    }
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      maxWidthClass="max-w-container-narrow"
      closeOnEscape={!isBusy}
      closeOnBackdrop={!isBusy}
      scrollBody
      align="start"
      header={
        <h2
          id={titleId}
          className="border-b border-border px-card-padding py-3 text-body font-weight-strong text-heading"
        >
          {t('business_offer_page_create')}
        </h2>
      }
      footer={
        <div className="flex flex-col gap-2 border-t border-border px-card-padding py-3">
          <BusinessActionError message={localError ? t(localError) : error} />
          <div className="flex flex-wrap justify-end gap-2">
            <BusinessButton disabled={isBusy} onClick={onClose}>
              {t('business_modal_cancel')}
            </BusinessButton>
            <BusinessButton variant="primary" busy={isBusy} onClick={() => void onCreate()}>
              {t('business_offer_page_create')}
            </BusinessButton>
          </div>
        </div>
      }
    >
      <div className="p-card-padding">
        <OfferPageFields
          kind={offer.kind}
          username={username}
          page={page}
          basics={basics}
          onChange={setPage}
          allowNone={false}
        />
      </div>
    </ModalShell>
  );
}
