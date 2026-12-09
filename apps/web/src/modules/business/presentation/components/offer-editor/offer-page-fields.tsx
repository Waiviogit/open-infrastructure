'use client';

import { useEffect, useState } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import type { MessageKey } from '@/i18n/types';
import { fetchDiscoverObjects } from '@/modules/discover/infrastructure/discover.client';
import type { SocialProjectedObjectView } from '@/modules/user-social/application/dto/user-social.dto';

import { formatTagsInput, parseTagsInput, type OblOfferKind } from '../../../domain/offer-form.types';
import {
  OFFER_PAGE_LIMITS,
  offerPageDraftForMode,
  offerPageObjectType,
  type OfferPageDraft,
  type OfferPageMode,
} from '../../../domain/offer-page-draft';
import { BUSINESS_FOCUS_RING } from '../../ui/classes';
import { offerEditorFieldClass, offerEditorLabelClass } from './offer-editor-field-styles';

const OWN_PAGES_LIMIT = 50;

const MODE_LABEL_KEYS: Record<OfferPageMode, MessageKey> = {
  new: 'business_offer_page_mode_new',
  existing: 'business_offer_page_mode_existing',
  none: 'business_offer_page_mode_none',
};

const MODES: readonly OfferPageMode[] = ['new', 'existing', 'none'];

function pageLabel(item: SocialProjectedObjectView): string {
  const name = item.fields['name'];
  return typeof name === 'string' && name.trim().length > 0 ? name.trim() : item.object_id;
}

export type OfferPageFieldsProps = {
  kind: OblOfferKind;
  username: string;
  page: OfferPageDraft;
  /** Offer basics that prefill a new page. */
  basics: { name?: string; description?: string; tags?: string[] };
  onChange: (page: OfferPageDraft) => void;
  /** Hide the "no page" choice (Manage: creating a page for a published offer). */
  allowNone?: boolean;
};

/** Offer page choice: create a page, add the offer to one of the author's pages, or skip. */
export function OfferPageFields({
  kind,
  username,
  page,
  basics,
  onChange,
  allowNone = true,
}: OfferPageFieldsProps) {
  const { t } = useI18n();
  const objectType = offerPageObjectType(kind);
  const [ownPages, setOwnPages] = useState<SocialProjectedObjectView[] | null>(null);
  const showExisting = page.mode === 'existing';

  useEffect(() => {
    if (!showExisting) {
      return;
    }
    const controller = new AbortController();
    void fetchDiscoverObjects({
      objectType,
      creator: username,
      sort: 'newest',
      limit: OWN_PAGES_LIMIT,
      signal: controller.signal,
    }).then((result) => {
      if (!controller.signal.aborted) {
        setOwnPages(result?.items ?? []);
      }
    });
    return () => controller.abort();
  }, [showExisting, objectType, username]);

  const modes = allowNone ? MODES : MODES.filter((mode) => mode !== 'none');

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body-sm text-fg-secondary">{t('business_offer_page_hint')}</p>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">{t('business_editor_step_page')}</legend>
        {modes.map((mode) => (
          <label
            key={mode}
            className={[
              'flex min-h-10 cursor-pointer items-center gap-2 rounded-btn border px-3 py-2 text-body-sm',
              page.mode === mode
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-border text-fg hover:bg-ghost-surface',
            ].join(' ')}
          >
            <input
              type="radio"
              name="offer-page-mode"
              value={mode}
              checked={page.mode === mode}
              onChange={() => onChange(offerPageDraftForMode(mode, basics))}
              className={`size-4 accent-accent ${BUSINESS_FOCUS_RING}`}
            />
            {t(MODE_LABEL_KEYS[mode])}
          </label>
        ))}
      </fieldset>

      {page.mode === 'new' ? (
        <div className="flex flex-col gap-4">
          <label className={offerEditorLabelClass}>
            {t('business_offer_page_field_name')}
            <input
              value={page.name}
              maxLength={OFFER_PAGE_LIMITS.name}
              onChange={(e) => onChange({ ...page, name: e.target.value })}
              className={offerEditorFieldClass}
            />
          </label>
          <label className={offerEditorLabelClass}>
            {t('business_offer_page_field_description')}
            <textarea
              value={page.description}
              maxLength={OFFER_PAGE_LIMITS.description}
              rows={4}
              onChange={(e) => onChange({ ...page, description: e.target.value })}
              className={offerEditorFieldClass}
            />
          </label>
          <label className={offerEditorLabelClass}>
            {t('business_offer_page_field_agent_description')}
            <textarea
              value={page.agentDescription}
              maxLength={OFFER_PAGE_LIMITS.agentDescription}
              rows={5}
              onChange={(e) => onChange({ ...page, agentDescription: e.target.value })}
              className={offerEditorFieldClass}
            />
            <span className="text-caption text-fg-secondary">
              {t('business_offer_page_field_agent_description_hint')}
            </span>
          </label>
          <label className={offerEditorLabelClass}>
            {t('business_offer_page_field_price')}
            <input
              value={page.price}
              maxLength={OFFER_PAGE_LIMITS.price}
              onChange={(e) => onChange({ ...page, price: e.target.value })}
              placeholder={t('business_offer_page_field_price_hint')}
              className={offerEditorFieldClass}
            />
          </label>
          <label className={offerEditorLabelClass}>
            {t('business_field_tags')}
            <input
              value={formatTagsInput(page.tags)}
              onChange={(e) => onChange({ ...page, tags: parseTagsInput(e.target.value) })}
              placeholder={t('business_field_tags_hint')}
              className={offerEditorFieldClass}
            />
          </label>
        </div>
      ) : null}

      {page.mode === 'existing' ? (
        ownPages === null ? (
          <p className="text-caption text-fg-secondary">{t('business_loading')}</p>
        ) : ownPages.length === 0 ? (
          <p className="text-body-sm text-fg-secondary">{t('business_offer_page_existing_empty')}</p>
        ) : (
          <ul className="flex flex-col gap-1 rounded-card border border-border bg-surface-alt p-2">
            {ownPages.map((item) => {
              const selected = page.objectId === item.object_id;
              return (
                <li key={item.object_id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ mode: 'existing', objectId: item.object_id })}
                    className={[
                      'flex min-h-10 w-full items-center justify-between gap-2 rounded-btn px-2 py-2 text-start text-body-sm transition-colors',
                      BUSINESS_FOCUS_RING,
                      selected
                        ? 'bg-accent-soft font-weight-label text-accent'
                        : 'text-fg hover:bg-ghost-surface',
                    ].join(' ')}
                  >
                    <span className="min-w-0 truncate">{pageLabel(item)}</span>
                    <span className="shrink-0 text-caption text-fg-secondary">{item.object_id}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </div>
  );
}
