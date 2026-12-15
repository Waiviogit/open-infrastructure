/** Read model returned by query-api `GET /query/v1/users/:name/profile`. */
export type UserProfileView = {
  name: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  coverImageUrl: string | null;
  followerCount: number;
  followingCount: number;
  postingCount: number;
  reputation: number;
  wobjectsWeight: number;
  is_following: boolean;
  viewer_bell: boolean;
  /** The viewer muted this account (Hive `follow` / `ignore`). */
  muted_by_viewer: boolean;
  /** Muted by governance moderators: its posts are hidden from everyone. */
  muted_by_governance: boolean;
};
