import { Module } from '@nestjs/common';
import { CategoriesModule } from '../domain/categories/categories.module';
import { DiscoverModule } from '../domain/discover';
import { GeoipModule } from '../domain/geoip';
import { FeedModule } from '../domain/feed';
import { ObjectUpdatesModule } from '../domain/object-updates';
import { InstacartModule } from '../domain/instacart';
import { PlacesModule } from '../domain/places';
import { ObjectsModule } from '../domain/objects';
import { SearchModule } from '../domain/search';
import { ShopModule } from '../domain/shop/shop.module';
import { SocialModule } from '../domain/social/social.module';
import { FavoritesModule } from '../domain/favorites/favorites.module';
import { ExpertiseModule } from '../domain/expertise/expertise.module';
import { UsersModule } from '../domain/users';
import { WalletModule } from '../domain/wallet';
import { WaivModule } from '../domain/waiv';
import { OblModule } from '../domain/obl';
import { MessagingModule } from '../domain/messaging/messaging.module';
import { McpController } from './mcp.controller';
import { McpService } from './mcp.service';
import { HubFeedModule } from '../domain/hub-feed';
import { ModerationModule } from '../domain/moderation';

@Module({
  imports: [
    ObjectsModule,
    InstacartModule,
    ObjectUpdatesModule,
    UsersModule,
    ModerationModule,
    FeedModule,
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
    HubFeedModule,
  ],
  controllers: [McpController],
  providers: [McpService],
})
export class McpModule {}
