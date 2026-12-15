import { Module } from '@nestjs/common';
import { RepositoriesModule } from '../../repositories/repositories.module';
import { GovernanceModule } from '../governance';
import { GetUserHiddenPostsEndpoint } from './get-user-hidden-posts.endpoint';
import { GetUserMutedAccountsEndpoint } from './get-user-muted-accounts.endpoint';
import { ModerationScopeResolver } from './moderation-scope-resolver.service';

@Module({
  imports: [GovernanceModule, RepositoriesModule],
  providers: [ModerationScopeResolver, GetUserHiddenPostsEndpoint, GetUserMutedAccountsEndpoint],
  exports: [ModerationScopeResolver, GetUserHiddenPostsEndpoint, GetUserMutedAccountsEndpoint],
})
export class ModerationModule {}
