export interface HiddenPostItemDto {
  author: string;
  permlink: string;
  /** Title of the indexed post; null for comments, threads and content that is not indexed. */
  title: string | null;
  /** ISO time of the block that carried the hide. */
  hiddenAt: string;
}

export interface HiddenPostsPageDto {
  items: HiddenPostItemDto[];
  cursor: string | null;
  hasMore: boolean;
}

export interface MutedAccountItemDto {
  name: string;
  avatarUrl: string | null;
}

export interface MutedAccountsPageDto {
  items: MutedAccountItemDto[];
  cursor: string | null;
  hasMore: boolean;
}
