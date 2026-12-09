'use client';

import { useI18n } from '@/i18n/providers/i18n-provider';

import { isPublishedOfferUpdate } from '../../../domain/offer-draft.schema';
import type { OblOfferKind, OfferDraftFields } from '../../../domain/offer-form.types';
import { resolveOfferPageDraft } from '../../../domain/offer-page-draft';
import { OfferPageFields } from './offer-page-fields';

export type OfferEditorPageStepProps = {
  username: string;
  kind: OblOfferKind;
  fields: OfferDraftFields;
  onFieldsChange: (fields: OfferDraftFields) => void;
};

/** Offer editor step: the offer page (signed offer / request object) published with the offer. */
export function OfferEditorPageStep({
  username,
  kind,
  fields,
  onFieldsChange,
}: OfferEditorPageStepProps) {
  const { t } = useI18n();

  if (isPublishedOfferUpdate(fields)) {
    return <p className="text-body-sm text-fg-secondary">{t('business_offer_page_update_note')}</p>;
  }

  return (
    <OfferPageFields
      kind={kind}
      username={username}
      page={resolveOfferPageDraft(fields)}
      basics={fields}
      onChange={(page) => onFieldsChange({ ...fields, page })}
    />
  );
}
