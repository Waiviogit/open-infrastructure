import { Module } from '@nestjs/common';
import { ObjectsDomainModule } from '@opden-data-layer/objects-domain';
import { AffiliateModule } from '../affiliate';
import { GovernanceModule } from '../governance';
import { ModerationModule } from '../moderation';
import { ObjectProjectionModule } from '../object-projection';
import { RepositoriesModule } from '../../repositories';
import { GetPostByKeyEndpoint } from './get-post-by-key.endpoint';
import { GetPostDiscussionEndpoint } from './get-post-discussion.endpoint';
import { GetPostVotersEndpoint } from './get-post-voters.endpoint';
import { PostRewardRatesCache } from './post-reward-rates.cache';
import { HiveGlobalPropertiesCache } from './hive-global-properties.cache';
import { PostRewardService } from './post-reward.service';
import { GetObjectPostsFeedEndpoint } from './get-object-posts-feed.endpoint';
import { GetObjectFeaturedPostEndpoint } from './get-object-featured-post.endpoint';
import { GetObjectThreadsFeedEndpoint } from './get-object-threads-feed.endpoint';
import { GetUserBlogFeedEndpoint } from './get-user-blog-feed.endpoint';
import { GetUserBlogObjectFiltersEndpoint } from './get-user-blog-object-filters.endpoint';
import { GetUserCommentsFeedEndpoint } from './get-user-comments-feed.endpoint';
import { GetUserMentionsFeedEndpoint } from './get-user-mentions-feed.endpoint';
import { GetUserThreadsFeedEndpoint } from './get-user-threads-feed.endpoint';
import { GetFollowedObjectsThreadsFeedEndpoint } from './get-followed-objects-threads-feed.endpoint';
import { GetUserActivityEndpoint } from './get-user-activity.endpoint';
import { GetHomeFeedEndpoint } from './get-home-feed.endpoint';
import { HiveAccountHistoryPagerService } from './hive-account-history-pager.service';
import { GetUserFeedUnreadCountsEndpoint } from './get-user-feed-unread-counts.endpoint';
import { MarkProfileFeedReadEndpoint } from './mark-profile-feed-read.endpoint';

@Module({
  imports: [
    RepositoriesModule,
    ObjectsDomainModule,
    GovernanceModule,
    ModerationModule,
    ObjectProjectionModule,
    AffiliateModule,
  ],
  providers: [
    GetObjectPostsFeedEndpoint,
    GetObjectFeaturedPostEndpoint,
    GetObjectThreadsFeedEndpoint,
    GetFollowedObjectsThreadsFeedEndpoint,
    GetUserBlogFeedEndpoint,
    GetUserBlogObjectFiltersEndpoint,
    GetUserThreadsFeedEndpoint,
    GetUserCommentsFeedEndpoint,
    GetUserMentionsFeedEndpoint,
    GetUserActivityEndpoint,
    GetHomeFeedEndpoint,
    HiveAccountHistoryPagerService,
    GetPostByKeyEndpoint,
    GetPostDiscussionEndpoint,
    GetPostVotersEndpoint,
    PostRewardRatesCache,
    HiveGlobalPropertiesCache,
    PostRewardService,
    GetUserFeedUnreadCountsEndpoint,
    MarkProfileFeedReadEndpoint,
  ],
  exports: [
    GetObjectPostsFeedEndpoint,
    GetObjectFeaturedPostEndpoint,
    GetObjectThreadsFeedEndpoint,
    GetFollowedObjectsThreadsFeedEndpoint,
    GetUserBlogFeedEndpoint,
    GetUserBlogObjectFiltersEndpoint,
    GetUserThreadsFeedEndpoint,
    GetUserCommentsFeedEndpoint,
    GetUserMentionsFeedEndpoint,
    GetUserActivityEndpoint,
    GetHomeFeedEndpoint,
    GetPostByKeyEndpoint,
    GetPostDiscussionEndpoint,
    GetPostVotersEndpoint,
    PostRewardRatesCache,
    HiveGlobalPropertiesCache,
    PostRewardService,
    GetUserFeedUnreadCountsEndpoint,
    MarkProfileFeedReadEndpoint,
  ],
})
export class FeedModule {}
