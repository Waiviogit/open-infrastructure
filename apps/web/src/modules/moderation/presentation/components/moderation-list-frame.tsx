'use client';

import type { ReactNode, RefObject } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';

export type ModerationListFrameProps = {
  title: string;
  emptyText: string;
  isEmpty: boolean;
  /** Inline error of the last Unhide / Unmute broadcast. */
  actionError: string | null;
  hasMore: boolean;
  pending: boolean;
  loadFailed: boolean;
  onLoadMore: () => void;
  sentinelRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
};

/** Title, empty state, rows and the load-more tail shared by the two moderation settings tabs. */
export function ModerationListFrame({
  title,
  emptyText,
  isEmpty,
  actionError,
  hasMore,
  pending,
  loadFailed,
  onLoadMore,
  sentinelRef,
  children,
}: ModerationListFrameProps) {
  const { t } = useI18n();

  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-section text-heading leading-display">{title}</h1>
      </header>
      {actionError ? (
        <p className="mb-3 text-body-sm text-error" role="alert">
          {actionError}
        </p>
      ) : null}
      {isEmpty ? (
        <p className="text-body-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="flex list-none flex-col gap-2 p-0">{children}</ul>
      )}
      {loadFailed ? (
        <p className="mt-3 text-body-sm text-error" role="alert">
          {t('moderation_list_load_error')}
        </p>
      ) : null}
      {hasMore ? (
        <div className="flex flex-col items-center gap-2 py-3">
          <div ref={sentinelRef} aria-hidden className="h-px w-full" />
          <button
            type="button"
            className={loadFailed ? 'text-body-sm text-link hover:underline' : 'sr-only'}
            disabled={pending}
            onClick={onLoadMore}
          >
            {t('load_more')}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export const MODERATION_LIST_ROW_CLASS =
  'flex items-center justify-between gap-3 rounded-card border border-border bg-surface/80 px-4 py-3';

export const MODERATION_LIST_ACTION_CLASS =
  'shrink-0 rounded-btn border border-border px-3 py-1.5 text-body-sm text-fg hover:bg-surface-control disabled:opacity-50';
