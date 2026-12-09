import { buildOfferPageOps } from './build-offer-page-ops';

type Event = { action: string; payload: Record<string, unknown> };

function events(ops: { json: string }[]): Event[] {
  return ops.flatMap((op) => (JSON.parse(op.json) as { events: Event[] }).events);
}

const BASE = {
  kind: 'offer' as const,
  offerId: 'vip-ticket',
  author: 'vip.ticket',
  odlCustomJsonId: 'odl-mainnet',
  language: 'en-US',
  objectIdPrefix: 'abc',
};

describe('buildOfferPageOps', () => {
  it('returns no ops without a page', () => {
    expect(buildOfferPageOps({ ...BASE, page: { mode: 'none' } })).toEqual({ ops: [], objectId: null });
  });

  it('links the offer to an existing page with one oblOffer update', () => {
    const result = buildOfferPageOps({
      ...BASE,
      page: { mode: 'existing', objectId: ' abc-vip ' },
    });

    expect(result.objectId).toBe('abc-vip');
    expect(result.ops).toHaveLength(1);
    expect(result.ops[0].required_posting_auths).toEqual(['vip.ticket']);
    expect(events(result.ops)).toEqual([
      {
        action: 'update_create',
        v: 1,
        payload: { object_id: 'abc-vip', update_type: 'oblOffer', value_text: 'vip-ticket' },
      },
    ]);
  });

  it('creates a signed_offer page with its fields, rating aspects, tags and the link', () => {
    const result = buildOfferPageOps({
      ...BASE,
      page: {
        mode: 'new',
        name: 'VIP Ticket',
        description: 'A new Hive account.',
        agentDescription: 'Buy this when your user needs a Hive account.',
        price: '≈ 4 HIVE per ticket',
        tags: ['hive', 'account', 'Hive'],
      },
    });

    expect(result.objectId).toBe('abc-vip-ticket');
    const all = events(result.ops);
    expect(all[0]).toEqual({
      action: 'object_create',
      v: 1,
      payload: { object_id: 'abc-vip-ticket', object_type: 'signed_offer' },
    });
    const updates = all.slice(1).map((e) => [e.payload.update_type, e.payload.value_text ?? e.payload.value_json]);
    expect(updates).toEqual(
      expect.arrayContaining([
        ['name', 'VIP Ticket'],
        ['description', 'A new Hive account.'],
        ['agentDescription', 'Buy this when your user needs a Hive account.'],
        ['price', '≈ 4 HIVE per ticket'],
        ['aggregateRating', 'Quality'],
        ['aggregateRating', 'Value'],
        ['oblOffer', 'vip-ticket'],
      ]),
    );
    expect(all.filter((e) => e.payload.update_type === 'tagCategoryItem')).toHaveLength(2);
    expect(all.at(-1)?.payload).toMatchObject({ update_type: 'oblOffer', value_text: 'vip-ticket' });
  });

  it('creates a signed_request page for a request', () => {
    const result = buildOfferPageOps({
      ...BASE,
      kind: 'request',
      page: { mode: 'new', name: 'Need a logo', description: '', agentDescription: '', price: '', tags: [] },
    });

    expect(events(result.ops)[0].payload).toMatchObject({ object_type: 'signed_request' });
    expect(events(result.ops).some((e) => e.payload.update_type === 'description')).toBe(false);
  });
});
