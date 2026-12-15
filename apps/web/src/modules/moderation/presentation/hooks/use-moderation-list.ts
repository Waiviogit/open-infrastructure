'use client';

import { useCallback, useState, useTransition } from 'react';

import { useInfiniteScroll, useSyncedPaginatedList } from '@/shared/presentation';

import type { ModerationListPage } from '../../domain/moderation-list.types';
import type { ModerationListResult } from '../../infrastructure/actions/moderation-lists.actions';

/** Paged settings list (hidden posts, muted accounts): server first page + infinite scroll. */
export function useModerationList<T>(
  initialPage: ModerationListPage<T>,
  loadMore: (cursor: string) => Promise<ModerationListResult<ModerationListPage<T>>>,
) {
  const { items, setItems, cursor, setCursor, hasMore, setHasMore } =
    useSyncedPaginatedList(initialPage);
  const [pending, startTransition] = useTransition();
  const [loadFailed, setLoadFailed] = useState(false);

  const onLoadMore = useCallback(() => {
    if (!cursor || pending) {
      return;
    }
    startTransition(async () => {
      const result = await loadMore(cursor);
      if (!result.ok) {
        setLoadFailed(true);
        return;
      }
      setLoadFailed(false);
      setItems((prev) => [...prev, ...result.page.items]);
      setCursor(result.page.cursor);
      setHasMore(result.page.hasMore);
    });
  }, [cursor, loadMore, pending, setCursor, setHasMore, setItems]);

  const { sentinelRef } = useInfiniteScroll({
    hasMore: hasMore && !loadFailed,
    isLoading: pending,
    onLoadMore,
  });

  return { items, setItems, hasMore, pending, loadFailed, onLoadMore, sentinelRef };
}
