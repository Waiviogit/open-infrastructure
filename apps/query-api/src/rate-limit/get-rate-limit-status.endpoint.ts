import { Injectable } from '@nestjs/common';

import type { LimitedTier } from '../constants/rate-limit.constants';
import { AccountTierResolver } from './account-tier-resolver.service';
import { rateLimitSubjectOf, type CountedIdentity } from './caller-identity';
import { RateLimiterService } from './rate-limiter.service';

export interface RateLimitStatusResponse {
  tier: LimitedTier;
  limits: { per_minute: number; per_day: number };
  /** Requests counted in the current minute and day; `null` when counters are unavailable. */
  usage: { minute: number; day: number } | null;
}

/** The signed-in account's tier, limits and current usage (shared by all its API keys). */
@Injectable()
export class GetRateLimitStatusEndpoint {
  constructor(
    private readonly tiers: AccountTierResolver,
    private readonly limiter: RateLimiterService,
  ) {}

  async execute(account: string): Promise<RateLimitStatusResponse> {
    const identity: CountedIdentity = { kind: 'account', account, via: 'jwt' };
    const tier = await this.tiers.tierFor(identity);
    const limits = this.limiter.limitsFor(tier);
    const usage = await this.limiter.usage(rateLimitSubjectOf(identity));
    return {
      tier,
      limits: { per_minute: limits.perMinute, per_day: limits.perDay },
      usage,
    };
  }
}
