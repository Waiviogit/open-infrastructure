import { OBJECT_TYPES, UPDATE_TYPES } from '@opden-data-layer/core';
import type { OblOfferLinksRepository } from '../../../repositories';
import { SignedOfferWriteGuard } from './signed-offer-write.guard';
import type { WriteGuardContext } from './write-guard';

function guardWithContracts(hasContract: boolean) {
  const hasContractOnLinkedOffers = jest.fn().mockResolvedValue(hasContract);
  const guard = new SignedOfferWriteGuard({
    hasContractOnLinkedOffers,
  } as unknown as OblOfferLinksRepository);
  return { guard, hasContractOnLinkedOffers };
}

function ctx(overrides: Partial<WriteGuardContext>): WriteGuardContext {
  return {
    action: 'update_create',
    object_type: OBJECT_TYPES.SIGNED_OFFER,
    object_id: 'abc-x-sync',
    object_creator: 'x.sync',
    event_creator: 'x.sync',
    ...overrides,
  };
}

describe('SignedOfferWriteGuard', () => {
  it('applies to both wrapper types only', () => {
    const { guard } = guardWithContracts(false);
    expect(guard.supports(ctx({}))).toBe(true);
    expect(guard.supports(ctx({ object_type: OBJECT_TYPES.SIGNED_REQUEST }))).toBe(true);
    expect(guard.supports(ctx({ object_type: OBJECT_TYPES.SERVICE_OFFER }))).toBe(false);
  });

  it.each(['update_create', 'update_vote'] as const)(
    '%s: allows the creator and rejects anyone else',
    async (action) => {
      const { guard } = guardWithContracts(true);
      await expect(guard.check(ctx({ action }))).resolves.toBeNull();
      await expect(guard.check(ctx({ action, event_creator: 'X.Sync' }))).resolves.toBeNull();
      await expect(guard.check(ctx({ action, event_creator: 'mallory' }))).resolves.toBe(
        'UNAUTHORIZED_SIGNED_OFFER_OP',
      );
    },
  );

  describe('rating (rank_vote on aggregateRating)', () => {
    const rating = { action: 'rank_vote', update_type: UPDATE_TYPES.AGGREGATE_RATING } as const;

    it('allows a contract party of a linked offer', async () => {
      const { guard, hasContractOnLinkedOffers } = guardWithContracts(true);
      await expect(guard.check(ctx({ ...rating, event_creator: 'Bob' }))).resolves.toBeNull();
      expect(hasContractOnLinkedOffers).toHaveBeenCalledWith('abc-x-sync', 'bob');
    });

    it('rejects an account without a contract', async () => {
      const { guard } = guardWithContracts(false);
      await expect(guard.check(ctx({ ...rating, event_creator: 'bob' }))).resolves.toBe(
        'RATING_REQUIRES_OBL_CONTRACT',
      );
    });

    it('rejects the creator rating their own offer', async () => {
      const { guard, hasContractOnLinkedOffers } = guardWithContracts(true);
      await expect(guard.check(ctx(rating))).resolves.toBe('RATING_BY_OFFER_AUTHOR');
      expect(hasContractOnLinkedOffers).not.toHaveBeenCalled();
    });
  });

  it('keeps other rank votes (e.g. gallery order) to the creator', async () => {
    const { guard } = guardWithContracts(true);
    const gallery = { action: 'rank_vote', update_type: UPDATE_TYPES.IMAGE_GALLERY } as const;
    await expect(guard.check(ctx(gallery))).resolves.toBeNull();
    await expect(guard.check(ctx({ ...gallery, event_creator: 'bob' }))).resolves.toBe(
      'UNAUTHORIZED_SIGNED_OFFER_OP',
    );
  });
});
