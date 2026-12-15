import { Module } from '@nestjs/common';
import { RepositoriesModule } from '../../repositories';
import { ModerationModule } from '../moderation';
import { GetUserHeadEndpoint } from './get-user-head.endpoint';
import { GetUserProfileEndpoint } from './get-user-profile.endpoint';
import { GetUserNotificationSettingsEndpoint } from './get-user-notification-settings.endpoint';
import { GetUserAccountSidebarEndpoint } from './get-user-account-sidebar.endpoint';
import { HiveAccountsCache } from './hive-accounts.cache';
import { HiveRewardFundCache } from './hive-reward-fund.cache';
import { WaivDieselPoolCache } from './waiv-diesel-pool.cache';
import { WaivRewardPoolCache } from './waiv-reward-pool.cache';

@Module({
  imports: [RepositoriesModule, ModerationModule],
  providers: [
    GetUserProfileEndpoint,
    GetUserHeadEndpoint,
    GetUserNotificationSettingsEndpoint,
    GetUserAccountSidebarEndpoint,
    HiveAccountsCache,
    HiveRewardFundCache,
    WaivRewardPoolCache,
    WaivDieselPoolCache,
  ],
  exports: [
    GetUserProfileEndpoint,
    GetUserHeadEndpoint,
    GetUserNotificationSettingsEndpoint,
    GetUserAccountSidebarEndpoint,
  ],
})
export class UsersModule {}
