import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthModule } from '@opden-data-layer/clients';

import { RepositoriesModule } from '../repositories';
import { AccountTierResolver } from './account-tier-resolver.service';
import { CallerIdentityService } from './caller-identity.service';
import { GetRateLimitStatusEndpoint } from './get-rate-limit-status.endpoint';
import { RateLimitGuard } from './rate-limit.guard';
import { RateLimiterService } from './rate-limiter.service';

/** Registers the global {@link RateLimitGuard}; see docs/spec/rate-limiting.md. */
@Module({
  imports: [JwtAuthModule, RepositoriesModule],
  providers: [
    CallerIdentityService,
    AccountTierResolver,
    RateLimiterService,
    GetRateLimitStatusEndpoint,
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
  exports: [GetRateLimitStatusEndpoint],
})
export class RateLimitModule {}
