import { Injectable } from '@nestjs/common';
import type { OblOffer } from '@opden-data-layer/odl-db-types';

import { normalizeHiveAccount } from '../../auth';
import { OblOfferLinksRepository } from '../../repositories';
import { OblRepository } from '../../repositories/obl.repository';

/** An OBL offer row with its signed offer / request wrapper object, if linked. */
export type OblOfferWithObject<T extends { offer_id: string } = OblOffer> = T & {
  object_id: string | null;
};

/** Latest version of one offer shown on a wrapper page. */
export type LinkedOblOffer = OblOffer & {
  /** The viewer is a party of a contract on this offer. */
  viewer_signed: boolean;
};

export interface WrapperOffersView {
  /** Offers linked to the wrapper, in link order, latest version each (any status). */
  linked_offers: LinkedOblOffer[];
  /** The viewer may rate the wrapper: a contract party of a linked offer, not its creator. */
  viewer_can_rate: boolean;
}

/**
 * Joins OBL offers and their single-author wrapper objects (`signed_offer` / `signed_request`).
 * @see docs/spec/obl/offer-objects.md
 */
@Injectable()
export class OblOfferObjectsService {
  constructor(
    private readonly obl: OblRepository,
    private readonly links: OblOfferLinksRepository,
  ) {}

  async withObjectIds<T extends { offer_id: string }>(
    offers: readonly T[],
  ): Promise<OblOfferWithObject<T>[]> {
    const objectIds = await this.links.findObjectIdsByOfferIds([
      ...new Set(offers.map((offer) => offer.offer_id)),
    ]);
    return offers.map((offer) => ({ ...offer, object_id: objectIds.get(offer.offer_id) ?? null }));
  }

  async forWrapper(input: {
    objectId: string;
    creator: string;
    viewerAccount?: string;
  }): Promise<WrapperOffersView> {
    const offerIds = await this.links.listLinkedOfferIds(input.objectId);
    const viewer = input.viewerAccount ? normalizeHiveAccount(input.viewerAccount) : null;
    const [offers, viewerOfferIds] = await Promise.all([
      this.obl.findLatestOffers(offerIds),
      viewer
        ? this.links.listOfferIdsWithContractParty(offerIds, viewer)
        : Promise.resolve([] as string[]),
    ]);

    const byId = new Map(offers.map((offer) => [offer.offer_id, offer]));
    const signed = new Set(viewerOfferIds);
    const linked_offers = offerIds.flatMap((offerId) => {
      const offer = byId.get(offerId);
      return offer ? [{ ...offer, viewer_signed: signed.has(offerId) }] : [];
    });
    const isCreator = viewer !== null && viewer === normalizeHiveAccount(input.creator);

    return { linked_offers, viewer_can_rate: !isCreator && signed.size > 0 };
  }
}
