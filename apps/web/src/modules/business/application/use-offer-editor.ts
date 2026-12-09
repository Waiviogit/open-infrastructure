'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useOblCustomJsonId, useOdlCustomJsonId } from '@/config/odl-network-provider';
import { useI18n } from '@/i18n/providers/i18n-provider';
import type { MessageKey } from '@/i18n/types';
import { generatePrefix } from '@/modules/object-create/domain/generate-object-id';
import type { HiveOperation } from '@opden-data-layer/hive-broadcast';

import {
  isPublishedOfferUpdate,
  normalizeOfferDraftForPublish,
  resolvePublishOfferId,
  validateOfferDraftForPublish,
} from '../domain/offer-draft.schema';
import {
  OFFER_EDITOR_STEPS,
  emptyOfferFields,
  normalizeLoadedOfferFields,
  type OfferDraftFields,
  type OfferDraftState,
  type OfferEditorStep,
} from '../domain/offer-form.types';
import { businessRoutes } from '../domain/routes';
import { resolveOfferPageDraft } from '../domain/offer-page-draft';
import { buildPublishOfferOp, buildUpdateOfferOp } from './build-obl-ops';
import {
  buildOfferPageOps,
  OFFER_PUBLISH_MAX_OPS_PER_TRX,
  type OfferPageOps,
} from './build-offer-page-ops';
import type { OblOfferDraftView } from '../infrastructure/clients/obl-drafts.server';
import { patchOblDraftAction } from '../infrastructure/actions/obl-drafts.actions';

export type UseOfferEditorOptions = {
  username: string;
  draft: OblOfferDraftView;
  /** `revalidate.offerId` refreshes cached reads of that offer after the broadcast. */
  broadcast: (
    operations: readonly HiveOperation[],
    revalidate?: { offerId?: string },
  ) => Promise<string | null>;
};

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export function useOfferEditor({
  username,
  draft,
  broadcast,
}: UseOfferEditorOptions) {
  const router = useRouter();
  const oblCustomJsonId = useOblCustomJsonId();
  const [step, setStep] = useState<OfferEditorStep>('basics');
  const [kind, setKind] = useState<'offer' | 'request'>(draft.kind);
  const [fields, setFields] = useState<OfferDraftFields>(() =>
    normalizeLoadedOfferFields({
      ...emptyOfferFields(),
      ...(draft.fields as OfferDraftFields),
    }),
  );
  const [legalText, setLegalText] = useState(draft.legalText ?? '');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishError, setPublishError] = useState<MessageKey | null>(null);
  const odlCustomJsonId = useOdlCustomJsonId();
  const { locale } = useI18n();
  // One prefix per editor session: a retried publish reuses the same wrapper object id.
  const [objectIdPrefix] = useState(generatePrefix);

  const state: OfferDraftState = useMemo(
    () => ({ kind, fields, legalText }),
    [kind, fields, legalText],
  );

  /** Saves the draft; the status reflects the real result (a failed PATCH never shows "Saved"). */
  const persist = useCallback(async (): Promise<boolean> => {
    setSaveState('saving');
    try {
      const result = await patchOblDraftAction(username, draft.draftId, {
        kind,
        fields,
        legalText: legalText || null,
      });
      setSaveState(result.ok ? 'saved' : 'error');
      return result.ok;
    } catch {
      setSaveState('error');
      return false;
    }
  }, [username, draft.draftId, kind, fields, legalText]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void persist();
    }, 800);
    return () => window.clearTimeout(timer);
  }, [persist]);

  const stepIndex = OFFER_EDITOR_STEPS.indexOf(step);

  const goBack = useCallback(() => {
    if (stepIndex > 0) {
      setStep(OFFER_EDITOR_STEPS[stepIndex - 1]);
    }
  }, [stepIndex]);

  const goNext = useCallback(() => {
    if (stepIndex < OFFER_EDITOR_STEPS.length - 1) {
      setStep(OFFER_EDITOR_STEPS[stepIndex + 1]);
    }
  }, [stepIndex]);

  const publish = useCallback(async () => {
    const validation = validateOfferDraftForPublish(state);
    if (!validation.ok) {
      return;
    }
    if (!(await persist())) {
      return;
    }
    const normalized = normalizeOfferDraftForPublish(state);
    const publishFields = { ...normalized.fields };
    const offerId = resolvePublishOfferId(publishFields, draft.draftId);
    publishFields.offerId = offerId;

    setPublishError(null);
    if (isPublishedOfferUpdate(publishFields)) {
      const txId = await broadcast(
        [
          buildUpdateOfferOp({
            oblCustomJsonId,
            author: username,
            offerId,
            fields: publishFields,
          }),
        ],
        { offerId },
      );
      if (txId) {
        router.push(businessRoutes.manageTab(kind, 'published'));
      }
      return;
    }

    const publishOp = buildPublishOfferOp({
      oblCustomJsonId,
      author: username,
      kind: normalized.kind,
      fields: publishFields,
    });
    let page: OfferPageOps;
    try {
      page = buildOfferPageOps({
        page: resolveOfferPageDraft(publishFields),
        kind: normalized.kind,
        offerId,
        author: username,
        odlCustomJsonId,
        language: locale,
        objectIdPrefix,
      });
    } catch {
      setPublishError('business_offer_page_error_build');
      return;
    }
    if (page.ops.length + 1 > OFFER_PUBLISH_MAX_OPS_PER_TRX) {
      setPublishError('business_offer_page_error_too_large');
      return;
    }

    // offer_publish first: the indexer checks the oblOffer link against the indexed offer.
    const txId = await broadcast([publishOp, ...page.ops]);
    if (txId) {
      router.push(
        page.objectId
          ? `/object/${encodeURIComponent(page.objectId)}`
          : businessRoutes.manageTab(kind, 'published'),
      );
    }
  }, [
    state,
    persist,
    draft.draftId,
    oblCustomJsonId,
    odlCustomJsonId,
    locale,
    objectIdPrefix,
    username,
    kind,
    broadcast,
    router,
  ]);

  return {
    step,
    setStep,
    kind,
    setKind,
    fields,
    setFields,
    legalText,
    setLegalText,
    saveState,
    retrySave: persist,
    previewOpen,
    setPreviewOpen,
    state,
    stepIndex,
    goBack,
    goNext,
    publish,
    publishError,
    previewHref: businessRoutes.offerDraftPreview(kind, draft.draftId),
    draftId: draft.draftId,
  };
}
