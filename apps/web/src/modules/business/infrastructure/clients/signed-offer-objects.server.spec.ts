jest.mock('server-only', () => ({}));

jest.mock('@/modules/user-profile/infrastructure/clients/query-api.client', () => ({
  queryApiFetch: jest.fn(),
}));

import { queryApiFetch } from '@/modules/user-profile/infrastructure/clients/query-api.client';

import { searchSignedOfferObjects } from './signed-offer-objects.server';

const queryApiFetchMock = queryApiFetch as jest.MockedFunction<typeof queryApiFetch>;

function requestedUrl(): URL {
  const path = queryApiFetchMock.mock.calls[0]?.[0] as string;
  return new URL(path, 'http://query-api');
}

function requestedHeaders(): Record<string, string> {
  const init = queryApiFetchMock.mock.calls[0]?.[1] as { headers: Record<string, string> };
  return init.headers;
}

describe('searchSignedOfferObjects', () => {
  beforeEach(() => {
    queryApiFetchMock.mockReset();
  });

  it('asks Discover for the wrapper type of the kind, newest first, with the filters', async () => {
    queryApiFetchMock.mockResolvedValue({ items: [], cursor: null, hasMore: false });

    await searchSignedOfferObjects({
      kind: 'request',
      q: ' tickets ',
      creator: ' VIP.Ticket ',
      cursor: 'c1',
      limit: 20,
      locale: 'en-US',
      viewer: 'alice',
    });

    const url = requestedUrl();
    expect(url.pathname).toBe('/query/v1/discover/objects');
    expect(url.searchParams.get('object_type')).toBe('signed_request');
    expect(url.searchParams.get('sort')).toBe('newest');
    expect(url.searchParams.get('q')).toBe('tickets');
    expect(url.searchParams.get('creator')).toBe('vip.ticket');
    expect(url.searchParams.get('cursor')).toBe('c1');
    expect(url.searchParams.get('limit')).toBe('20');
    expect(requestedHeaders()).toMatchObject({ 'X-Locale': 'en-US', 'X-Viewer': 'alice' });
  });

  it('omits empty filters and the viewer header for a guest', async () => {
    queryApiFetchMock.mockResolvedValue({ items: [], cursor: null, hasMore: false });

    await searchSignedOfferObjects({ kind: 'offer', q: ' ', limit: 20, locale: 'de-DE' });

    const url = requestedUrl();
    expect(url.searchParams.get('object_type')).toBe('signed_offer');
    expect(url.searchParams.has('q')).toBe(false);
    expect(url.searchParams.has('creator')).toBe(false);
    expect(url.searchParams.has('cursor')).toBe(false);
    expect(requestedHeaders()['X-Viewer']).toBeUndefined();
  });

  it('returns null when the API fails or answers with an unexpected shape', async () => {
    queryApiFetchMock.mockResolvedValueOnce(null);
    await expect(
      searchSignedOfferObjects({ kind: 'offer', limit: 20, locale: 'en-US' }),
    ).resolves.toBeNull();

    queryApiFetchMock.mockResolvedValueOnce({ items: 'nope' });
    await expect(
      searchSignedOfferObjects({ kind: 'offer', limit: 20, locale: 'en-US' }),
    ).resolves.toBeNull();
  });

  it('parses a page of offer pages', async () => {
    queryApiFetchMock.mockResolvedValue({
      items: [
        {
          object_id: 'vip-ticket-page',
          object_type: 'signed_offer',
          semantic_type: null,
          fields: { name: 'VIP Ticket', price: '≈ 4 HIVE per ticket' },
        },
      ],
      cursor: 'next',
      hasMore: true,
    });

    const page = await searchSignedOfferObjects({ kind: 'offer', limit: 20, locale: 'en-US' });

    expect(page?.items.map((o) => o.object_id)).toEqual(['vip-ticket-page']);
    expect(page?.cursor).toBe('next');
    expect(page?.hasMore).toBe(true);
  });
});
