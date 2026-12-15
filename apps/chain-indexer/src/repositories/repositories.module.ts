import { Module } from '@nestjs/common';
import { ObjectsCoreRepository } from './objects-core.repository';
import { ObjectUpdatesRepository } from './object-updates.repository';
import { ValidityVotesRepository } from './validity-votes.repository';
import { RankVotesRepository } from './rank-votes.repository';
import { AccountsCurrentRepository } from './accounts-current.repository';
import { ObjectFavoriteRepository } from './object-favorite.repository';
import { ObjectOwnershipRepository } from './object-ownership.repository';
import { AggregatedObjectRepository } from './aggregated-object.repository';
import { PostsRepository } from './posts.repository';
import { PostRepliesRepository } from './post-replies.repository';
import { ThreadRepliesRepository } from './thread-replies.repository';
import { SocialGraphRepository } from './social-graph.repository';
import { ThreadsRepository } from './threads.repository';
import { PostSyncQueueRepository } from './post-sync-queue.repository';
import { PostReblogPendingRepository } from './post-reblog-pending.repository';
import { AccountSyncQueueRepository } from './account-sync-queue.repository';
import { BatchImportQueueRepository } from './batch-import-queue.repository';
import { CanonicalRecomputeRepository } from './canonical-recompute.repository';
import { SiteRegistryRepository } from './site-registry.repository';
import { ObjectCategoriesRepository } from './object-categories.repository';
import { ObjectCategoriesSyncQueueRepository } from './object-categories-sync-queue.repository';
import { CategoryScopeRebuildService } from '@opden-data-layer/category-scopes';
import { CategoryScopeRebuildProvider } from './category-scope-rebuild.provider';
import {
  ObjectSearchQueueRepository,
  ObjectSearchRebuildService,
} from '@opden-data-layer/object-search';
import { ObjectSearchProviders } from './object-search.providers';
import { ObjectCategoriesRelatedSyncQueueRepository } from './object-categories-related-sync-queue.repository';
import { ObjectTagCategoryItemsRepository } from './object-tag-category-items.repository';
import { ObjectTagCategoriesSyncQueueRepository } from './object-tag-categories-sync-queue.repository';
import { UserMetadataRepository } from './user-metadata.repository';
import { UserNotificationSettingsRepository } from './user-notification-settings.repository';
import { UserShopDeselectRepository } from './user-shop-deselect.repository';
import { UserObjectPowersRepository } from './user-object-powers.repository';
import { UserObjectFollowsRepository } from './user-object-follows.repository';
import { PostObjectRelatedImagesRepository } from './post-object-related-images.repository';
import { UserDelegationsRepository } from './user-delegations.repository';
import { UserRcDelegationsRepository } from './user-rc-delegations.repository';
import { UserAccountAuthsRepository } from './user-account-auths.repository';
import { HiveEngineSwapsRepository } from './hive-engine-swaps.repository';
import { HiveEngineDepositRecordsRepository } from './hive-engine-deposit-records.repository';
import { OblRepository } from './obl.repository';
import { OblOfferLinksRepository } from './obl-offer-links.repository';
import { ChannelsRepository } from './channels.repository';
import { MessagesRepository } from './messages.repository';
import { PostHidesRepository } from './post-hides.repository';

@Module({
  providers: [
    ObjectsCoreRepository,
    ObjectUpdatesRepository,
    ValidityVotesRepository,
    RankVotesRepository,
    AccountsCurrentRepository,
    ObjectFavoriteRepository,
    ObjectOwnershipRepository,
    AggregatedObjectRepository,
    PostsRepository,
    PostRepliesRepository,
    SocialGraphRepository,
    ThreadsRepository,
    ThreadRepliesRepository,
    PostSyncQueueRepository,
    PostReblogPendingRepository,
    AccountSyncQueueRepository,
    BatchImportQueueRepository,
    CanonicalRecomputeRepository,
    SiteRegistryRepository,
    ObjectCategoriesRepository,
    ObjectCategoriesSyncQueueRepository,
    CategoryScopeRebuildProvider,
    ...ObjectSearchProviders,
    ObjectCategoriesRelatedSyncQueueRepository,
    ObjectTagCategoryItemsRepository,
    ObjectTagCategoriesSyncQueueRepository,
    UserMetadataRepository,
    UserNotificationSettingsRepository,
    UserShopDeselectRepository,
    UserObjectPowersRepository,
    UserObjectFollowsRepository,
    PostObjectRelatedImagesRepository,
    UserDelegationsRepository,
    UserRcDelegationsRepository,
    UserAccountAuthsRepository,
    HiveEngineSwapsRepository,
    HiveEngineDepositRecordsRepository,
    OblRepository,
    OblOfferLinksRepository,
    ChannelsRepository,
    MessagesRepository,
    PostHidesRepository,
  ],
  exports: [
    ObjectsCoreRepository,
    ObjectUpdatesRepository,
    ValidityVotesRepository,
    RankVotesRepository,
    AccountsCurrentRepository,
    ObjectFavoriteRepository,
    ObjectOwnershipRepository,
    AggregatedObjectRepository,
    PostsRepository,
    PostRepliesRepository,
    SocialGraphRepository,
    ThreadsRepository,
    ThreadRepliesRepository,
    PostSyncQueueRepository,
    PostReblogPendingRepository,
    AccountSyncQueueRepository,
    BatchImportQueueRepository,
    CanonicalRecomputeRepository,
    SiteRegistryRepository,
    ObjectCategoriesRepository,
    ObjectCategoriesSyncQueueRepository,
    CategoryScopeRebuildService,
    ObjectSearchQueueRepository,
    ObjectSearchRebuildService,
    ObjectCategoriesRelatedSyncQueueRepository,
    ObjectTagCategoryItemsRepository,
    ObjectTagCategoriesSyncQueueRepository,
    UserMetadataRepository,
    UserNotificationSettingsRepository,
    UserShopDeselectRepository,
    UserObjectPowersRepository,
    UserObjectFollowsRepository,
    PostObjectRelatedImagesRepository,
    UserDelegationsRepository,
    UserRcDelegationsRepository,
    UserAccountAuthsRepository,
    HiveEngineSwapsRepository,
    HiveEngineDepositRecordsRepository,
    OblRepository,
    OblOfferLinksRepository,
    ChannelsRepository,
    MessagesRepository,
    PostHidesRepository,
  ],
})
export class RepositoriesModule {}
