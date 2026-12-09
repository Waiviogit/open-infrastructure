import type { OblOffer } from '@opden-data-layer/odl-db-types';

import type { OblOfferLinksRepository } from '../../repositories';
import type { OblRepository } from '../../repositories/obl.repository';
import { OblOfferObjectsService } from './obl-offer-objects.service';

function offer(offerId: string, version = 1): OblOffer {
  return { offer_id: offerId, version, author: 'alice', status: 'active' } as unknown as OblOffer;
}

function makeService(opts: {
  objectIds?: Map<string, string>;
  linked?: string[];
  latest?: OblOffer[];
  viewerOfferIds?: string[];
}) {
  const links = {
    findObjectIdsByOfferIds: jest.fn().mockResolvedValue(opts.objectIds ?? new Map()),
    listLinkedOfferIds: jest.fn().mockResolvedValue(opts.linked ?? []),
    listOfferIdsWithContractParty: jest.fn().mockResolvedValue(opts.viewerOfferIds ?? []),
  };
  const obl = { findLatestOffers: jest.fn().mockResolvedValue(opts.latest ?? []) };
  const service = new OblOfferObjectsService(
    obl as unknown as OblRepository,
    links as unknown as OblOfferLinksRepository,
  );
  return { service, links, obl };
}

describe('OblOfferObjectsService', () => {
  describe('withObjectIds', () => {
    it('attaches the wrapper object id or null', async () => {
      const { service, links } = makeService({ objectIds: new Map([['o1', 'wrapper-1']]) });

      const result = await service.withObjectIds([offer('o1'), offer('o2'), offer('o1', 2)]);

      expect(links.findObjectIdsByOfferIds).toHaveBeenCalledWith(['o1', 'o2']);
      expect(result.map((r) => r.object_id)).toEqual(['wrapper-1', null, 'wrapper-1']);
    });
  });

  describe('forWrapper', () => {
    it('returns linked offers in link order with viewer_signed', async () => {
      const { service, links } = makeService({
        linked: ['o2', 'o1', 'gone'],
        latest: [offer('o1', 3), offer('o2')],
        viewerOfferIds: ['o1'],
      });

      const view = await service.forWrapper({
        objectId: 'w',
        creator: 'alice',
        viewerAccount: ' Bob ',
      });

      expect(links.listOfferIdsWithContractParty).toHaveBeenCalledWith(['o2', 'o1', 'gone'], 'bob');
      expect(view.linked_offers.map((o) => [o.offer_id, o.version, o.viewer_signed])).toEqual([
        ['o2', 1, false],
        ['o1', 3, true],
      ]);
      expect(view.viewer_can_rate).toBe(true);
    });

    it('does not let a viewer without a contract rate', async () => {
      const { service } = makeService({ linked: ['o1'], latest: [offer('o1')] });

      const view = await service.forWrapper({ objectId: 'w', creator: 'alice', viewerAccount: 'bob' });

      expect(view.viewer_can_rate).toBe(false);
    });

    it('does not let the creator rate even as a contract party', async () => {
      const { service } = makeService({
        linked: ['o1'],
        latest: [offer('o1')],
        viewerOfferIds: ['o1'],
      });

      const view = await service.forWrapper({ objectId: 'w', creator: 'Alice', viewerAccount: 'alice' });

      expect(view.viewer_can_rate).toBe(false);
      expect(view.linked_offers[0].viewer_signed).toBe(true);
    });

    it('skips the contract lookup for anonymous viewers', async () => {
      const { service, links } = makeService({ linked: ['o1'], latest: [offer('o1')] });

      const view = await service.forWrapper({ objectId: 'w', creator: 'alice' });

      expect(links.listOfferIdsWithContractParty).not.toHaveBeenCalled();
      expect(view).toEqual({
        linked_offers: [expect.objectContaining({ offer_id: 'o1', viewer_signed: false })],
        viewer_can_rate: false,
      });
    });
  });
});
