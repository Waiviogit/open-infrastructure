import { OBJECT_TYPES, UPDATE_TYPES } from '@opden-data-layer/core';
import type { ObjectUpdatesRepository, OblOfferLinksRepository } from '../../../repositories';
import type { OblRepository } from '../../../repositories/obl.repository';
import { OblOfferLinkGuard } from './obl-offer-link.guard';
import type { WriteGuardContext } from './write-guard';

type Setup = {
  offer?: { author: string; kind: 'offer' | 'request' } | null;
  linkedObjectId?: string | null;
  updateValue?: string | null;
};

function setup({ offer, linkedObjectId = null, updateValue = 'offer-1' }: Setup = {}) {
  const findLatestOffer = jest
    .fn()
    .mockResolvedValue(offer === undefined ? { author: 'x.sync', kind: 'offer' } : offer);
  const findLinkedObjectId = jest.fn().mockResolvedValue(linkedObjectId);
  const findByUpdateId = jest
    .fn()
    .mockResolvedValue(updateValue === null ? null : { value_text: updateValue });
  const guard = new OblOfferLinkGuard(
    { findLatestOffer } as unknown as OblRepository,
    { findLinkedObjectId } as unknown as OblOfferLinksRepository,
    { findByUpdateId } as unknown as ObjectUpdatesRepository,
  );
  return { guard, findLatestOffer, findLinkedObjectId };
}

function ctx(overrides: Partial<WriteGuardContext> = {}): WriteGuardContext {
  return {
    action: 'update_create',
    object_type: OBJECT_TYPES.SIGNED_OFFER,
    object_id: 'abc-x-sync',
    object_creator: 'x.sync',
    event_creator: 'x.sync',
    update_type: UPDATE_TYPES.OBL_OFFER,
    value_text: 'offer-1',
    ...overrides,
  };
}

describe('OblOfferLinkGuard', () => {
  it('applies to oblOffer creates and to votes that make a link valid', () => {
    const { guard } = setup();
    expect(guard.supports(ctx())).toBe(true);
    expect(guard.supports(ctx({ action: 'update_vote', vote: 'for' }))).toBe(true);
    expect(guard.supports(ctx({ action: 'update_vote', vote: 'remove' }))).toBe(true);
    expect(guard.supports(ctx({ action: 'update_vote', vote: 'against' }))).toBe(false);
    expect(guard.supports(ctx({ update_type: UPDATE_TYPES.NAME }))).toBe(false);
    expect(guard.supports(ctx({ object_type: OBJECT_TYPES.SERVICE_OFFER }))).toBe(false);
  });

  it('links an existing offer of the same author and kind', async () => {
    const { guard, findLatestOffer } = setup();
    await expect(guard.check(ctx({ value_text: ' offer-1 ' }))).resolves.toBeNull();
    expect(findLatestOffer).toHaveBeenCalledWith('offer-1');
  });

  it('accepts a request on a signed_request wrapper', async () => {
    const { guard } = setup({ offer: { author: 'x.sync', kind: 'request' } });
    await expect(
      guard.check(ctx({ object_type: OBJECT_TYPES.SIGNED_REQUEST })),
    ).resolves.toBeNull();
  });

  it('rejects a missing offer', async () => {
    const { guard } = setup({ offer: null });
    await expect(guard.check(ctx())).resolves.toBe('OBL_OFFER_NOT_FOUND');
  });

  it("rejects someone else's offer", async () => {
    const { guard } = setup({ offer: { author: 'alice', kind: 'offer' } });
    await expect(guard.check(ctx())).resolves.toBe('OBL_OFFER_AUTHOR_MISMATCH');
  });

  it('rejects a request on a signed_offer wrapper', async () => {
    const { guard } = setup({ offer: { author: 'x.sync', kind: 'request' } });
    await expect(guard.check(ctx())).resolves.toBe('OBL_OFFER_KIND_MISMATCH');
  });

  it('rejects an offer already linked to another wrapper', async () => {
    const { guard } = setup({ linkedObjectId: 'other-page' });
    await expect(guard.check(ctx())).resolves.toBe('OBL_OFFER_ALREADY_LINKED');
  });

  it('leaves an invalid value to the update schema check', async () => {
    const { guard, findLatestOffer } = setup();
    await expect(guard.check(ctx({ value_text: 42 }))).resolves.toBeNull();
    expect(findLatestOffer).not.toHaveBeenCalled();
  });

  it('re-validating vote: ignores the voted link itself, rejects when the offer moved on', async () => {
    const free = setup();
    const vote = ctx({ action: 'update_vote', vote: 'for', update_id: 'u-1', value_text: undefined });
    await expect(free.guard.check(vote)).resolves.toBeNull();
    expect(free.findLinkedObjectId).toHaveBeenCalledWith('offer-1', { excludeUpdateId: 'u-1' });

    const taken = setup({ linkedObjectId: 'other-page' });
    await expect(taken.guard.check(vote)).resolves.toBe('OBL_OFFER_ALREADY_LINKED');
  });
});
