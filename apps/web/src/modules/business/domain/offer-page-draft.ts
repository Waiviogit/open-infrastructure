import { UPDATE_STRING_MAX } from '@opden-data-layer/core/update-registry';

import type { MessageKey } from '@/i18n/types';

import { OBL_CATALOG_OBJECT_TYPES } from './obl-catalog-types';
import type { OblOfferKind } from './offer-form.types';

/**
 * The offer page (signed offer / request wrapper object) chosen in the offer editor:
 * - `new` — create a wrapper with these fields and link the offer;
 * - `existing` — link the offer to one of the author's wrappers (another tariff);
 * - `none` — publish the offer without a page.
 * @see docs/spec/obl/offer-objects.md
 */
export type OfferPageDraft =
  | {
      mode: 'new';
      name: string;
      description: string;
      agentDescription: string;
      price: string;
      tags: string[];
    }
  | { mode: 'existing'; objectId: string }
  | { mode: 'none' };

export type OfferPageMode = OfferPageDraft['mode'];

/** Wrapper field limits: the ODL update schemas of these fields. */
export const OFFER_PAGE_LIMITS = {
  name: UPDATE_STRING_MAX.NAME,
  description: UPDATE_STRING_MAX.DESCRIPTION,
  agentDescription: UPDATE_STRING_MAX.DESCRIPTION,
  price: UPDATE_STRING_MAX.SHORT_TOKEN,
  tag: UPDATE_STRING_MAX.SHORT_TOKEN,
} as const;

/** Tag category the wrapper's tags go into (its `supposed_updates`). */
export const OFFER_PAGE_TAG_CATEGORY = 'Category';

export type OfferPageErrorCode = 'page_name_required' | 'page_object_required' | 'page_too_long';

export const OFFER_PAGE_ERROR_MESSAGE_KEYS: Record<OfferPageErrorCode, MessageKey> = {
  page_name_required: 'business_offer_page_error_name_required',
  page_object_required: 'business_offer_page_error_object_required',
  page_too_long: 'business_offer_page_error_too_long',
};

export function offerPageObjectType(kind: OblOfferKind): string {
  return kind === 'offer'
    ? OBL_CATALOG_OBJECT_TYPES.SIGNED_OFFER
    : OBL_CATALOG_OBJECT_TYPES.SIGNED_REQUEST;
}

function readText(raw: Record<string, unknown>, key: string): string {
  const value = raw[key];
  return typeof value === 'string' ? value : '';
}

/**
 * The saved page choice of a draft, or a new page prefilled from the offer basics
 * (name, description, tags) when the draft has none yet.
 */
export function resolveOfferPageDraft(fields: {
  page?: unknown;
  name?: string;
  description?: string;
  tags?: string[];
}): OfferPageDraft {
  const raw = fields.page;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>;
    if (record.mode === 'none') {
      return { mode: 'none' };
    }
    if (record.mode === 'existing') {
      return { mode: 'existing', objectId: readText(record, 'objectId') };
    }
    if (record.mode === 'new') {
      const tags = Array.isArray(record.tags)
        ? record.tags.filter((t): t is string => typeof t === 'string')
        : [];
      return {
        mode: 'new',
        name: readText(record, 'name'),
        description: readText(record, 'description'),
        agentDescription: readText(record, 'agentDescription'),
        price: readText(record, 'price'),
        tags,
      };
    }
  }
  return {
    mode: 'new',
    name: fields.name ?? '',
    description: fields.description ?? '',
    agentDescription: '',
    price: '',
    tags: [...(fields.tags ?? [])],
  };
}

/** Switches mode, keeping a new page prefilled from the offer basics. */
export function offerPageDraftForMode(
  mode: OfferPageMode,
  fields: { name?: string; description?: string; tags?: string[] },
): OfferPageDraft {
  if (mode === 'none') {
    return { mode: 'none' };
  }
  if (mode === 'existing') {
    return { mode: 'existing', objectId: '' };
  }
  return resolveOfferPageDraft({ ...fields, page: undefined });
}

export function normalizeOfferPageTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of tags) {
    const trimmed = tag.trim();
    const key = trimmed.toLowerCase();
    if (trimmed.length > 0 && trimmed.length <= OFFER_PAGE_LIMITS.tag && !seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

export function validateOfferPageDraft(page: OfferPageDraft): OfferPageErrorCode[] {
  if (page.mode === 'none') {
    return [];
  }
  if (page.mode === 'existing') {
    return page.objectId.trim().length > 0 ? [] : ['page_object_required'];
  }
  const errors: OfferPageErrorCode[] = [];
  if (page.name.trim().length === 0) {
    errors.push('page_name_required');
  }
  if (
    page.name.trim().length > OFFER_PAGE_LIMITS.name ||
    page.description.trim().length > OFFER_PAGE_LIMITS.description ||
    page.agentDescription.trim().length > OFFER_PAGE_LIMITS.agentDescription ||
    page.price.trim().length > OFFER_PAGE_LIMITS.price
  ) {
    errors.push('page_too_long');
  }
  return errors;
}
