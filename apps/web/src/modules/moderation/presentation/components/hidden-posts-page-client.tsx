'use client';

import { useI18n } from '@/i18n/providers/i18n-provider';

import type { HiddenPostItem, HiddenPostsPage } from '../../domain/moderation-list.types';
import { moderationContentKey } from '../../domain/moderation-session';
import { loadMoreHiddenPostsAction } from '../../infrastructure/actions/moderation-lists.actions';
import { useModerationBroadcast } from '../hooks/use-moderation-broadcast';
import { useModerationList } from '../hooks/use-moderation-list';
import {
  MODERATION_LIST_ACTION_CLASS,
  MODERATION_LIST_ROW_CLASS,
  ModerationListFrame,
} from './moderation-list-frame';

export type HiddenPostsPageClientProps = {
  username: string;
  initialPage: HiddenPostsPage;
};

const keyOf = (item: HiddenPostItem) => moderationContentKey(item.author, item.permlink);

/** Settings tab: posts and comments the signed-in account hid, each with "Unhide". */
export function HiddenPostsPageClient({ username, initialPage }: HiddenPostsPageClientProps) {
  const { t } = useI18n();
  const list = useModerationList(initialPage, loadMoreHiddenPostsAction);
  const broadcast = useModerationBroadcast(username);

  async function unhide(item: HiddenPostItem) {
    const done = await broadcast.run({
      kind: 'unhide',
      author: item.author,
      permlink: item.permlink,
    });
    if (done) {
      list.setItems((prev) => prev.filter((row) => keyOf(row) !== keyOf(item)));
    }
  }

  return (
    <ModerationListFrame
      title={t('hidden_posts')}
      emptyText={t('hidden_posts_empty')}
      isEmpty={list.items.length === 0}
      actionError={broadcast.error}
      hasMore={list.hasMore}
      pending={list.pending}
      loadFailed={list.loadFailed}
      onLoadMore={list.onLoadMore}
      sentinelRef={list.sentinelRef}
    >
      {list.items.map((item) => (
        <li key={keyOf(item)} className={MODERATION_LIST_ROW_CLASS}>
          <div className="min-w-0">
            <p className="truncate text-body-sm font-weight-label text-fg">
              {item.title ?? item.permlink}
            </p>
            <p className="truncate text-caption text-muted">@{item.author}</p>
          </div>
          <button
            type="button"
            className={MODERATION_LIST_ACTION_CLASS}
            disabled={broadcast.pending}
            onClick={() => void unhide(item)}
          >
            {t('unhide')}
          </button>
        </li>
      ))}
    </ModerationListFrame>
  );
}
