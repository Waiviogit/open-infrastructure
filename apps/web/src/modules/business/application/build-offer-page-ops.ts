import { UPDATE_TYPES } from '@opden-data-layer/core/update-types';
import { buildOdlUpdateCreateOp, type CustomJsonOp } from '@opden-data-layer/hive-broadcast';

import {
  buildEditorQuickCreateOps,
  prepareEditorQuickCreateFields,
} from '@/modules/object-create/application/build-editor-quick-create-ops';
import type { FieldEntry } from '@/modules/object-create';

import {
  OFFER_PAGE_TAG_CATEGORY,
  normalizeOfferPageTags,
  offerPageObjectType,
  type OfferPageDraft,
} from '../domain/offer-page-draft';
import type { OblOfferKind } from '../domain/offer-form.types';

/** Hive allows this many ops in one transaction for an offer publish with its page. */
export const OFFER_PUBLISH_MAX_OPS_PER_TRX = 5;

export type BuildOfferPageOpsInput = {
  page: OfferPageDraft;
  kind: OblOfferKind;
  offerId: string;
  author: string;
  odlCustomJsonId: string;
  /** Locale of the localizable wrapper fields (name, descriptions, price). */
  language: string;
  /** Fixed per editor session so a retry reuses the same object id. */
  objectIdPrefix?: string;
};

export type OfferPageOps = {
  ops: CustomJsonOp[];
  /** The wrapper the offer gets linked to, or null without a page. */
  objectId: string | null;
};

function textEntry(updateType: string, value: string, language: string): FieldEntry {
  return { entryKey: `offer-page:${updateType}`, updateType, value: value.trim(), locale: language };
}

/** Wrapper fields over the seeded ones (rating aspects, tag category) of the type. */
function newPageFields(
  seeded: FieldEntry[],
  page: Extract<OfferPageDraft, { mode: 'new' }>,
  offerId: string,
  language: string,
): FieldEntry[] {
  const overrides: FieldEntry[] = [
    textEntry(UPDATE_TYPES.DESCRIPTION, page.description, language),
    textEntry(UPDATE_TYPES.AGENT_DESCRIPTION, page.agentDescription, language),
    textEntry(UPDATE_TYPES.PRICE, page.price, language),
  ].filter((entry) => typeof entry.value === 'string' && entry.value.length > 0);
  const overridden = new Set(overrides.map((entry) => entry.updateType));

  const tags: FieldEntry[] = normalizeOfferPageTags(page.tags).map((tag) => ({
    entryKey: `offer-page:tag:${tag}`,
    updateType: UPDATE_TYPES.TAG_CATEGORY_ITEM,
    value: { category: OFFER_PAGE_TAG_CATEGORY, value: tag },
    locale: language,
  }));

  return [
    ...seeded.filter((entry) => !overridden.has(entry.updateType)),
    ...overrides,
    ...tags,
    {
      entryKey: 'offer-page:oblOffer',
      updateType: UPDATE_TYPES.OBL_OFFER,
      value: offerId,
    },
  ];
}

/**
 * ODL ops that create or link the offer page. They go into the same transaction **after**
 * the `offer_publish` op, so the indexer already has the offer when it checks the link.
 * @see docs/spec/obl/offer-objects.md#publishing
 */
export function buildOfferPageOps(input: BuildOfferPageOpsInput): OfferPageOps {
  const { page } = input;
  if (page.mode === 'none') {
    return { ops: [], objectId: null };
  }

  if (page.mode === 'existing') {
    const objectId = page.objectId.trim();
    return {
      objectId,
      ops: [
        buildOdlUpdateCreateOp({
          id: input.odlCustomJsonId,
          objectId,
          creator: input.author,
          updateType: UPDATE_TYPES.OBL_OFFER,
          valueKind: 'text',
          value: input.offerId,
          required_posting_auths: [input.author],
        }),
      ],
    };
  }

  const objectType = offerPageObjectType(input.kind);
  const prepared = prepareEditorQuickCreateFields(
    objectType,
    input.language,
    page.name,
    input.objectIdPrefix,
  );
  const ops = buildEditorQuickCreateOps({
    objectId: prepared.objectId,
    objectType,
    creator: input.author,
    odlCustomJsonId: input.odlCustomJsonId,
    fields: newPageFields(prepared.fields, page, input.offerId, input.language),
    language: input.language,
  });
  return { ops, objectId: prepared.objectId };
}
