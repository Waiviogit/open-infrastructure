import 'server-only';

import { queryApiFetch } from '@/modules/user-profile/infrastructure/clients/query-api.client';
import { queryApiCacheTags } from '@/shared/infrastructure/query/query-api-cache-tags';

import {
  hiddenPostsPageSchema,
  mutedAccountsPageSchema,
} from '../../application/dto/moderation-lists.dto';
import type { HiddenPostsPage, MutedAccountsPage } from '../../domain/moderation-list.types';

function listPath(accountName: string, list: 'hidden-posts' | 'muted', cursor: string | null): string {
  const search = new URLSearchParams();
  if (cursor) {
    search.set('cursor', cursor);
  }
  const query = search.toString();
  const base = `/query/v1/users/${encodeURIComponent(accountName)}/${list}`;
  return query.length > 0 ? `${base}?${query}` : base;
}

/** Posts and comments the account hid, newest hide first. `null` when the read failed. */
export async function fetchUserHiddenPosts(
  accountName: string,
  cursor: string | null,
): Promise<HiddenPostsPage | null> {
  const raw = await queryApiFetch<unknown>(listPath(accountName, 'hidden-posts', cursor), {
    cacheTags: [queryApiCacheTags.userHiddenPosts(accountName)],
  });
  const parsed = hiddenPostsPageSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Accounts the account muted, by name. `null` when the read failed. */
export async function fetchUserMutedAccounts(
  accountName: string,
  cursor: string | null,
): Promise<MutedAccountsPage | null> {
  const raw = await queryApiFetch<unknown>(listPath(accountName, 'muted', cursor), {
    cacheTags: [queryApiCacheTags.userMuted(accountName)],
  });
  const parsed = mutedAccountsPageSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
