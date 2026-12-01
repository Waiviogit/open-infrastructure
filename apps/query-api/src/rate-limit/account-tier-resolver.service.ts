import { Injectable } from '@nestjs/common';

import type { LimitedTier } from '../constants/rate-limit.constants';
import type { CountedIdentity } from './caller-identity';

/**
 * Maps a caller to its limit tier. Every account is `standard` today; a paid plan
 * will be looked up here by account, without changing the guard or the tier table.
 */
@Injectable()
export class AccountTierResolver {
  async tierFor(identity: CountedIdentity): Promise<LimitedTier> {
    return identity.kind === 'account' ? 'standard' : 'anon';
  }
}
