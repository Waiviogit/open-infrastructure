'use server';

/**
 * Public Server Action endpoints: each one returns without a session, so an anonymous caller
 * cannot reset query-api caches of any account or object at will.
 */
import { revalidatePath, updateTag } from 'next/cache';
import { getRequestUser } from '@/shared/infrastructure/auth/get-request-user.server';

import { queryApiCacheTags } from './query-api-cache-tags';

function objectPath(objectId: string): string {
  return `/object/${encodeURIComponent(objectId.trim())}`;
}

function userProfilePath(accountName: string): string {
  return `/user-profile/${encodeURIComponent(accountName.trim())}`;
}

function userPublicTransfersPath(accountName: string): string {
  return `/@${encodeURIComponent(accountName.trim())}/transfers`;
}

/** All wallet summary caches after any L1 or Engine wallet broadcast. */
export async function revalidateUserWalletAfterBroadcast(
  accountName: string,
): Promise<void> {
  if (!(await getRequestUser())) {
    return;
  }
  const name = accountName.trim().toLowerCase();
  if (name.length === 0) {
    return;
  }
  updateTag(queryApiCacheTags.userWaivWallet(name));
  updateTag(queryApiCacheTags.userHiveWallet(name));
  updateTag(queryApiCacheTags.userEngineWallet(name));
  updateTag(queryApiCacheTags.userAccountSidebar(name));
  updateTag(queryApiCacheTags.userHiveHpDelegations(name));
  updateTag(queryApiCacheTags.userHiveRcDelegations(name));
  updateTag(queryApiCacheTags.userEngineTokenDelegations(name, 'WAIV'));
  updateTag(queryApiCacheTags.userActivityFeed(name, 'wallet'));
  revalidatePath(userPublicTransfersPath(name), 'page');
  revalidatePath(`${userProfilePath(name)}/transfers`, 'page');
}

/** @deprecated Use {@link revalidateUserWalletAfterBroadcast}. */
export async function revalidateUserWaivWalletAfterBroadcast(
  accountName: string,
): Promise<void> {
  await revalidateUserWalletAfterBroadcast(accountName);
}

/** @deprecated Use {@link revalidateUserWalletAfterBroadcast}. */
export async function revalidateUserHiveWalletAfterBroadcast(
  accountName: string,
): Promise<void> {
  await revalidateUserWalletAfterBroadcast(accountName);
}

/** After on-chain mutations on an object page (authority, follow, updates, rating, …). */
export async function revalidateObjectAfterBroadcast(
  objectId: string,
  options?: { updateId?: string; mentionedObjectIds?: readonly string[] },
): Promise<void> {
  if (!(await getRequestUser())) {
    return;
  }
  const id = objectId.trim();
  if (id.length === 0) {
    return;
  }
  updateTag(queryApiCacheTags.objectHead(id));
  updateTag(queryApiCacheTags.objectOwnership(id));
  updateTag(queryApiCacheTags.objectFavoritedBy(id));
  updateTag(queryApiCacheTags.objectFollowers(id));
  updateTag(queryApiCacheTags.objectExperts(id));
  updateTag(queryApiCacheTags.objectUpdates(id));
  const updateId = options?.updateId?.trim();
  if (updateId && updateId.length > 0) {
    updateTag(queryApiCacheTags.objectUpdate(id, updateId));
  }
  updateTag(queryApiCacheTags.objectPostsFeed(id));
  updateTag(queryApiCacheTags.objectFeaturedPost(id));
  updateTag(queryApiCacheTags.objectThreadsFeed(id));
  updateTag(queryApiCacheTags.objectChannel(id));
  updateTag(queryApiCacheTags.objectChannelMessages(id));
  for (const mentionedId of options?.mentionedObjectIds ?? []) {
    const trimmed = mentionedId.trim();
    if (trimmed.length > 0 && trimmed !== id) {
      updateTag(queryApiCacheTags.objectChannelMessages(trimmed));
    }
  }
  revalidatePath(objectPath(id), 'layout');
}

/**
 * User profile hero, followers/following tabs, follow bell, and the account's hub
 * My feed + rail (follows, favorites and ownership decide both).
 */
export async function revalidateUserSocialAfterBroadcast(accountName: string): Promise<void> {
  if (!(await getRequestUser())) {
    return;
  }
  const name = accountName.trim().toLowerCase();
  if (name.length === 0) {
    return;
  }
  updateTag(queryApiCacheTags.homeFeed(name));
  updateTag(queryApiCacheTags.homeFeedFilters(name));
  updateTag(queryApiCacheTags.userHead(name));
  updateTag(queryApiCacheTags.userProfile(name));
  updateTag(queryApiCacheTags.userAccountSidebar(name));
  updateTag(queryApiCacheTags.userFollowers(name));
  updateTag(queryApiCacheTags.userFollowing(name));
  updateTag(queryApiCacheTags.userFollowingObjects(name));
  updateTag(queryApiCacheTags.userFavoritesTypes(name));
  updateTag(queryApiCacheTags.userFavorites(name));
  updateTag(queryApiCacheTags.userFavoritesMap(name));
  revalidatePath(userProfilePath(name), 'layout');
}

/** User permissions (authority grantors/grantees) after grant/revoke broadcast. */
export async function revalidateUserPermissionsAfterBroadcast(
  accountName: string,
): Promise<void> {
  if (!(await getRequestUser())) {
    return;
  }
  const name = accountName.trim().toLowerCase();
  if (name.length === 0) {
    return;
  }
  updateTag(queryApiCacheTags.userAuthorityGrantors(name));
  updateTag(queryApiCacheTags.userAuthorityGrantees(name));
  revalidatePath(`${userProfilePath(name)}/permissions`, 'page');
  revalidatePath(`/@${encodeURIComponent(name)}/permissions`, 'page');
}

/** Hub FEED tab after vote/comment/reblog broadcast. */
export async function revalidateHomeFeedAfterBroadcast(
  viewerUsername?: string | null,
): Promise<void> {
  if (!(await getRequestUser())) {
    return;
  }
  updateTag(queryApiCacheTags.homeFeed('guest'));
  const name = viewerUsername?.trim().toLowerCase();
  if (name && name.length > 0) {
    updateTag(queryApiCacheTags.homeFeed(name));
  }
  revalidatePath('/', 'page');
}

/** Profile feed tabs and messaging caches after vote/comment/channel broadcast. */
export async function revalidateUserFeedAfterBroadcast(accountName: string): Promise<void> {
  await revalidateMessagingAfterBroadcast(accountName);
}

/** Messaging channel list/detail/messages after OSL channel or message mutations. */
export async function revalidateMessagingAfterBroadcast(
  accountName: string,
  channelId?: string,
): Promise<void> {
  if (!(await getRequestUser())) {
    return;
  }
  const name = accountName.trim().toLowerCase();
  if (name.length === 0) {
    return;
  }
  updateTag(queryApiCacheTags.viewerChannels(name));
  const id = channelId?.trim();
  if (id && id.length > 0) {
    updateTag(queryApiCacheTags.channelDetail(id));
    updateTag(queryApiCacheTags.channelMessages(id));
  }
  updateTag(queryApiCacheTags.userBlogFeed(name));
  updateTag(queryApiCacheTags.userThreadsFeed(name));
  updateTag(queryApiCacheTags.userCommentsFeed(name));
  updateTag(queryApiCacheTags.userMentionsFeed(name));
  updateTag(queryApiCacheTags.userActivityFeed(name));
  revalidatePath(userProfilePath(name), 'layout');
}

/**
 * After the signed-in account hid / unhid a post or muted / unmuted an account. Resets the actor's
 * own feeds and settings lists plus the caches of the target (its post, or the author's profile and
 * feeds). Other viewers' feeds are left to expire: a personal action must not drop everyone's cache.
 */
export async function revalidateModerationAfterBroadcast(target: {
  author: string;
  permlink?: string;
}): Promise<void> {
  const user = await getRequestUser();
  if (!user) {
    return;
  }
  const actor = user.username.trim().toLowerCase();
  const author = target.author.trim().toLowerCase();
  if (author.length === 0) {
    return;
  }
  updateTag(queryApiCacheTags.userHiddenPosts(actor));
  updateTag(queryApiCacheTags.userMuted(actor));
  updateTag(queryApiCacheTags.homeFeed(actor));
  updateTag(queryApiCacheTags.userMentionsFeed(actor));
  updateTag(queryApiCacheTags.userBlogFeed(author));
  updateTag(queryApiCacheTags.userThreadsFeed(author));
  updateTag(queryApiCacheTags.userCommentsFeed(author));
  const permlink = target.permlink?.trim();
  if (permlink && permlink.length > 0) {
    updateTag(queryApiCacheTags.post(author, permlink));
  } else {
    updateTag(queryApiCacheTags.postAuthor(author));
    updateTag(queryApiCacheTags.userProfile(author));
  }
  revalidatePath(userProfilePath(author), 'layout');
  revalidatePath('/', 'page');
}

/** Notification settings after OSL update_user_notification_settings broadcast. */
export async function revalidateNotificationSettingsAfterBroadcast(
  accountName: string,
): Promise<void> {
  if (!(await getRequestUser())) {
    return;
  }
  const name = accountName.trim().toLowerCase();
  if (name.length === 0) {
    return;
  }
  updateTag(queryApiCacheTags.userNotificationSettings(name));
  revalidatePath('/notifications/settings', 'page');
}
