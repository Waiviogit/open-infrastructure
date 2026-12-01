import { Module } from '@nestjs/common';
import { ApiKeysRepository } from './api-keys.repository';
import { ChallengesRepository } from './challenges.repository';
import { IdentitiesRepository } from './identities.repository';
import { RefreshSessionsRepository } from './refresh-sessions.repository';

@Module({
  providers: [
    ApiKeysRepository,
    ChallengesRepository,
    IdentitiesRepository,
    RefreshSessionsRepository,
  ],
  exports: [
    ApiKeysRepository,
    ChallengesRepository,
    IdentitiesRepository,
    RefreshSessionsRepository,
  ],
})
export class RepositoriesModule {}
