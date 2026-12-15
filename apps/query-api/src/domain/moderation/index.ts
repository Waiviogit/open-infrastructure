export { ModerationModule } from './moderation.module';
export { GetUserHiddenPostsEndpoint } from './get-user-hidden-posts.endpoint';
export { GetUserMutedAccountsEndpoint } from './get-user-muted-accounts.endpoint';
export {
  MODERATION_LIST_MAX_PAGE,
  moderationListQuerySchema,
  type ModerationListQuery,
} from './moderation-list.schema';
export type {
  HiddenPostItemDto,
  HiddenPostsPageDto,
  MutedAccountItemDto,
  MutedAccountsPageDto,
} from './moderation-list.types';
export { ModerationScopeResolver } from './moderation-scope-resolver.service';
export { buildModerationScope } from './moderation-scope';
export { pruneBlockedDiscussion, type DiscussionTreeShape } from './prune-blocked-discussion';
