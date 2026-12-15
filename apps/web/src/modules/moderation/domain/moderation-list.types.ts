/** One row of `GET /query/v1/users/:name/hidden-posts`. */
export type HiddenPostItem = {
  author: string;
  permlink: string;
  /** `null` when the hidden content is not indexed (or is a comment without a title). */
  title: string | null;
  hiddenAt: string;
};

/** One row of `GET /query/v1/users/:name/muted`. */
export type MutedAccountItem = {
  name: string;
  avatarUrl: string | null;
};

export type ModerationListPage<T> = {
  items: T[];
  cursor: string | null;
  hasMore: boolean;
};

export type HiddenPostsPage = ModerationListPage<HiddenPostItem>;
export type MutedAccountsPage = ModerationListPage<MutedAccountItem>;
