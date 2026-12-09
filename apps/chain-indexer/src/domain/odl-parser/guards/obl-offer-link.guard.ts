import { Injectable } from '@nestjs/common';
import {
  isSignedOfferWrapperType,
  oblOfferIdSchema,
  signedOfferWrapperTypeForKind,
  UPDATE_TYPES,
} from '@opden-data-layer/core';
import { ObjectUpdatesRepository, OblOfferLinksRepository } from '../../../repositories';
import { OblRepository } from '../../../repositories/obl.repository';
import { normalizeHiveAccountName } from '../../hive-delegation';
import type { WriteGuard, WriteGuardContext, WriteGuardResult } from './write-guard';

/**
 * An `oblOffer` link on a signed offer / request wrapper must point at an existing OBL offer
 * of the same author and matching kind, and an offer belongs to one wrapper only. Checked when
 * the link is created and when a vote would make it valid again (`for` / `remove`).
 * @see docs/spec/obl/offer-objects.md
 */
@Injectable()
export class OblOfferLinkGuard implements WriteGuard {
  constructor(
    private readonly oblRepository: OblRepository,
    private readonly offerLinks: OblOfferLinksRepository,
    private readonly objectUpdatesRepository: ObjectUpdatesRepository,
  ) {}

  supports(ctx: WriteGuardContext): boolean {
    if (!isSignedOfferWrapperType(ctx.object_type) || ctx.update_type !== UPDATE_TYPES.OBL_OFFER) {
      return false;
    }
    return (
      ctx.action === 'update_create' || (ctx.action === 'update_vote' && ctx.vote !== 'against')
    );
  }

  async check(ctx: WriteGuardContext): Promise<WriteGuardResult> {
    if (ctx.action === 'update_create') {
      const parsed = oblOfferIdSchema.safeParse(ctx.value_text);
      if (!parsed.success) {
        return null;
      }
      return this.checkLink(ctx, parsed.data);
    }

    if (!ctx.update_id) {
      return null;
    }
    const update = await this.objectUpdatesRepository.findByUpdateId(ctx.update_id);
    if (!update?.value_text) {
      return null;
    }
    return this.checkLink(ctx, update.value_text, ctx.update_id);
  }

  private async checkLink(
    ctx: WriteGuardContext,
    offerId: string,
    excludeUpdateId?: string,
  ): Promise<WriteGuardResult> {
    const offer = await this.oblRepository.findLatestOffer(offerId);
    if (!offer) {
      return 'OBL_OFFER_NOT_FOUND';
    }
    if (normalizeHiveAccountName(offer.author) !== normalizeHiveAccountName(ctx.object_creator)) {
      return 'OBL_OFFER_AUTHOR_MISMATCH';
    }
    if (signedOfferWrapperTypeForKind(offer.kind) !== ctx.object_type) {
      return 'OBL_OFFER_KIND_MISMATCH';
    }
    const linkedObjectId = await this.offerLinks.findLinkedObjectId(offerId, { excludeUpdateId });
    if (linkedObjectId && linkedObjectId !== ctx.object_id) {
      return 'OBL_OFFER_ALREADY_LINKED';
    }
    return null;
  }
}
