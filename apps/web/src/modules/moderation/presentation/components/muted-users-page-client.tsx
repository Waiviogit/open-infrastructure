'use client';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { UserAvatar } from '@/shared/presentation';
import { ProfilePageLink } from '@/shared/presentation/components/profile-page-link';

import type { MutedAccountItem, MutedAccountsPage } from '../../domain/moderation-list.types';
import { loadMoreMutedAccountsAction } from '../../infrastructure/actions/moderation-lists.actions';
import { useModerationBroadcast } from '../hooks/use-moderation-broadcast';
import { useModerationList } from '../hooks/use-moderation-list';
import {
  MODERATION_LIST_ACTION_CLASS,
  MODERATION_LIST_ROW_CLASS,
  ModerationListFrame,
} from './moderation-list-frame';

export type MutedUsersPageClientProps = {
  username: string;
  initialPage: MutedAccountsPage;
};

/** Settings tab: accounts the signed-in account muted, each with "Unmute". */
export function MutedUsersPageClient({ username, initialPage }: MutedUsersPageClientProps) {
  const { t } = useI18n();
  const list = useModerationList(initialPage, loadMoreMutedAccountsAction);
  const broadcast = useModerationBroadcast(username);

  async function unmute(item: MutedAccountItem) {
    const done = await broadcast.run({ kind: 'unmute', account: item.name });
    if (done) {
      list.setItems((prev) => prev.filter((row) => row.name !== item.name));
    }
  }

  return (
    <ModerationListFrame
      title={t('muted_users')}
      emptyText={t('muted_users_empty')}
      isEmpty={list.items.length === 0}
      actionError={broadcast.error}
      hasMore={list.hasMore}
      pending={list.pending}
      loadFailed={list.loadFailed}
      onLoadMore={list.onLoadMore}
      sentinelRef={list.sentinelRef}
    >
      {list.items.map((item) => (
        <li key={item.name} className={MODERATION_LIST_ROW_CLASS}>
          <ProfilePageLink
            accountName={item.name}
            className="flex min-w-0 items-center gap-3 hover:underline"
          >
            <UserAvatar username={item.name} avatarUrl={item.avatarUrl} size={32} />
            <span className="truncate text-body-sm font-weight-label text-fg">@{item.name}</span>
          </ProfilePageLink>
          <button
            type="button"
            className={MODERATION_LIST_ACTION_CLASS}
            disabled={broadcast.pending}
            onClick={() => void unmute(item)}
          >
            {t('unmute')}
          </button>
        </li>
      ))}
    </ModerationListFrame>
  );
}
