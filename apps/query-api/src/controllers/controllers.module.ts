import { Module } from '@nestjs/common';
import { AuthModule } from '../auth';
import { DraftsModule } from '../domain/drafts/drafts.module';
import { FeedModule } from '../domain/feed';
import { MessagingModule } from '../domain/messaging';
import { InstacartModule } from '../domain/instacart';
import { ObjectsModule } from '../domain/objects';
import { UsersModule } from '../domain/users';
import { CategoriesModule } from '../domain/categories/categories.module';
import { ShopModule } from '../domain/shop/shop.module';
import { SocialModule } from '../domain/social/social.module';
import { FavoritesModule } from '../domain/favorites/favorites.module';
import { ExpertiseModule } from '../domain/expertise/expertise.module';
import { ObjectUpdatesModule } from '../domain/object-updates';
import { CurrencyController } from './currency.controller';
import { ObjectsController } from './objects.controller';
import { UserPostDraftsController } from './user-post-drafts.controller';
import { PostsController } from './posts.controller';
import { UsersController } from './users.controller';
import { UserThreadsController } from './user-threads.controller';
import { UserActivityController } from './user-activity.controller';
import { SearchController } from './search.controller';
import { SearchModule } from '../domain/search';
import { DiscoverController } from './discover.controller';
import { CategoriesController } from './categories.controller';
import { DiscoverModule } from '../domain/discover';
import { GeoipModule } from '../domain/geoip';
import { WalletModule } from '../domain/wallet';
import { WaivModule } from '../domain/waiv';
import { WaivController } from './waiv.controller';
import { OblModule } from '../domain/obl';
import { UserWalletController } from './user-wallet.controller';
import { HiveWalletAdvancedReportController } from './hive-wallet-advanced-report.controller';
import { HiveWalletDepositController } from './hive-wallet-deposit.controller';
import { WaivWalletAdvancedReportController } from './waiv-wallet-advanced-report.controller';
import { WaivWalletGeneratedReportController } from './waiv-wallet-generated-report.controller';
import { OblOfferDraftsController } from './obl-offer-drafts.controller';
import { OblController } from './obl.controller';
import { ChannelsController } from './channels.controller';
import { PlacesController } from './places.controller';
import { PlacesModule } from '../domain/places';
// Activity notes are paused: not stored, listed or edited (docs/apps/query-api/spec/activity-message-notes.md).
// import { ActivityNotesModule } from '../domain/activity-notes';
// import { ActivityMessageNotesController } from './activity-message-notes.controller';
import { HubFeedModule } from '../domain/hub-feed';
import { ModerationModule } from '../domain/moderation';
import { HubFeedController } from './hub-feed.controller';
import { HubFeedFiltersController } from './hub-feed-filters.controller';
import { SystemAlertsIngestModule } from '../domain/system-alerts-ingest';
import { SystemAlertsController } from './system-alerts.controller';
import { RateLimitModule } from '../rate-limit';
import { RateLimitController } from './rate-limit.controller';

@Module({
  imports: [
    ObjectsModule,
    InstacartModule,
    ObjectUpdatesModule,
    UsersModule,
    ModerationModule,
    FeedModule,
    DraftsModule,
    AuthModule,
    CategoriesModule,
    ShopModule,
    SocialModule,
    FavoritesModule,
    ExpertiseModule,
    SearchModule,
    DiscoverModule,
    GeoipModule,
    WalletModule,
    WaivModule,
    OblModule,
    MessagingModule,
    PlacesModule,
    // ActivityNotesModule,
    HubFeedModule,
    SystemAlertsIngestModule,
    RateLimitModule,
  ],
  controllers: [
    ObjectsController,
    UsersController,
    UserThreadsController,
    UserActivityController,
    UserWalletController,
    HiveWalletAdvancedReportController,
    HiveWalletDepositController,
    WaivWalletAdvancedReportController,
    WaivWalletGeneratedReportController,
    PostsController,
    HubFeedController,
    HubFeedFiltersController,
    UserPostDraftsController,
    CurrencyController,
    WaivController,
    SearchController,
    DiscoverController,
    CategoriesController,
    OblOfferDraftsController,
    OblController,
    ChannelsController,
    PlacesController,
    SystemAlertsController,
    RateLimitController,
    // ActivityMessageNotesController,
  ],
})
export class ControllersModule {}
