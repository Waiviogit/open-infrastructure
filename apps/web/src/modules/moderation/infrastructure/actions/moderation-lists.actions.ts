'use server';

import { getRequestUser } from '@/shared/infrastructure/auth/get-request-user.server';

import type { HiddenPostsPage, MutedAccountsPage } from '../../domain/moderation-list.types';
import { fetchUserHiddenPosts, fetchUserMutedAccounts } from '../clients/moderation-lists.client';

export type ModerationListResult<T> = { ok: true; page: T } | { ok: false };

/** Next page of the signed-in account's hidden posts. */
export async function loadMoreHiddenPostsAction(
  cursor: string,
): Promise<ModerationListResult<HiddenPostsPage>> {
  const user = await getRequestUser();
  if (!user) {
    return { ok: false };
  }
  const page = await fetchUserHiddenPosts(user.username, cursor);
  return page ? { ok: true, page } : { ok: false };
}

/** Next page of the signed-in account's muted accounts. */
export async function loadMoreMutedAccountsAction(
  cursor: string,
): Promise<ModerationListResult<MutedAccountsPage>> {
  const user = await getRequestUser();
  if (!user) {
    return { ok: false };
  }
  const page = await fetchUserMutedAccounts(user.username, cursor);
  return page ? { ok: true, page } : { ok: false };
}
