import { Injectable } from '@nestjs/common';
import { isSignedOfferWrapperType, UPDATE_TYPES } from '@opden-data-layer/core';
import { OblOfferLinksRepository } from '../../../repositories';
import { normalizeHiveAccountName } from '../../hive-delegation';
import type { WriteGuard, WriteGuardContext, WriteGuardResult } from './write-guard';

/**
 * Signed offer / request wrappers are single-author: only the creator writes updates and
 * votes on them. Ratings (`aggregateRating` rank votes) are the exception: they come from
 * accounts that signed a contract on an offer linked to the wrapper, never from its creator.
 * @see docs/spec/obl/offer-objects.md
 */
@Injectable()
export class SignedOfferWriteGuard implements WriteGuard {
  constructor(private readonly offerLinks: OblOfferLinksRepository) {}

  supports(ctx: WriteGuardContext): boolean {
    return isSignedOfferWrapperType(ctx.object_type);
  }

  async check(ctx: WriteGuardContext): Promise<WriteGuardResult> {
    const actor = normalizeHiveAccountName(ctx.event_creator);
    const isCreator = actor === normalizeHiveAccountName(ctx.object_creator);

    if (ctx.action === 'rank_vote' && ctx.update_type === UPDATE_TYPES.AGGREGATE_RATING) {
      if (!actor || isCreator) {
        return 'RATING_BY_OFFER_AUTHOR';
      }
      const signed = await this.offerLinks.hasContractOnLinkedOffers(ctx.object_id, actor);
      return signed ? null : 'RATING_REQUIRES_OBL_CONTRACT';
    }

    return isCreator ? null : 'UNAUTHORIZED_SIGNED_OFFER_OP';
  }
}
