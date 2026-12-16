'use client';

import { useCallback, useState, useTransition } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { useInfiniteScroll, useSyncedPaginatedList } from '@/shared/presentation';

import type {
  PaginatedFollowingObjectsView,
  UserObjectListSort,
  LoadMoreUserSocialObjectsFn,
} from '@/modules/user-social/application/dto/user-social.dto';

import { UserSocialObjectRow } from './user-social-object-row';
import { UserSocialObjectsSort } from './user-social-objects-sort';

export type UserSocialObjectsListProps = {
  profileAccountName: string;
  initialPage: PaginatedFollowingObjectsView;
  sort: UserObjectListSort;
  locale: string;
  viewerUsername: string | null;
  loadMoreAction: LoadMoreUserSocialObjectsFn;
};

type ObjectRow = PaginatedFollowingObjectsView['items'][number];

function appendUnique(prev: ObjectRow[], next: ObjectRow[]): ObjectRow[] {
  const seen = new Set(prev.map((row) => row.object_id));
  return [...prev, ...next.filter((row) => !seen.has(row.object_id))];
}

export function UserSocialObjectsList({
  profileAccountName,
  initialPage,
  sort,
  locale,
  viewerUsername,
  loadMoreAction,
}: UserSocialObjectsListProps) {
  const { t } = useI18n();
  const { items, setItems, hasMore, setHasMore } = useSyncedPaginatedList(initialPage);
  const [pending, startTransition] = useTransition();
  const [loadError, setLoadError] = useState(false);

  const onLoadMore = useCallback(() => {
    if (!hasMore || pending) {
      return;
    }
    setLoadError(false);
    startTransition(async () => {
      try {
        const next = await loadMoreAction(profileAccountName, sort, locale, items.length);
        const known = new Set(items.map((o) => o.object_id));
        const addsRows = next.items.some((o) => !known.has(o.object_id));
        setItems((prev) => appendUnique(prev, next.items));
        // A page without new rows ends pagination even when the server still reports more.
        setHasMore(addsRows && next.hasMore);
      } catch {
        setLoadError(true);
      }
    });
  }, [
    hasMore,
    pending,
    loadMoreAction,
    profileAccountName,
    sort,
    locale,
    items,
    setHasMore,
    setItems,
  ]);

  // A failed page pauses auto-loading; the visible button below is the manual retry.
  const { sentinelRef } = useInfiniteScroll({
    hasMore: hasMore && !loadError,
    isLoading: pending,
    onLoadMore,
  });

  return (
    <section
      className="rounded-card border border-border bg-surface/80 p-card-padding"
      aria-labelledby={`social-objects-${profileAccountName}`}
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        <h2 id={`social-objects-${profileAccountName}`} className="sr-only">
          {t('objects')}
        </h2>
        <UserSocialObjectsSort />
      </div>
      {items.length === 0 ? (
        <p className="text-body-sm text-muted">{t('social_list_empty_objects')}</p>
      ) : (
        <>
          <ul>
            {items.map((o) => (
              <UserSocialObjectRow
                key={o.object_id}
                object={o}
                profileAccountName={profileAccountName}
                viewerUsername={viewerUsername}
              />
            ))}
          </ul>
          {hasMore ? (
            <div className="mt-4 flex flex-col items-center gap-2">
              <div ref={sentinelRef} aria-hidden className="h-1 w-full" />
              <button
                type="button"
                disabled={pending}
                className={
                  loadError
                    ? 'rounded-btn border border-border bg-surface-control px-4 py-2 text-body-sm font-weight-label text-fg hover:bg-surface-control-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50'
                    : 'sr-only'
                }
                onClick={onLoadMore}
              >
                {t('load_more')}
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
