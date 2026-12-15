import type { HiddenPostRow, PostHidesRepository } from '../../repositories';
import { decodeFeedCursor, encodeFeedCursor } from '../feed/feed-cursor';
import { GetUserHiddenPostsEndpoint } from './get-user-hidden-posts.endpoint';

function row(permlink: string, hiddenAtUnix: number, title: string | null = null): HiddenPostRow {
  return { author: 'alice', permlink, hidden_at_unix: hiddenAtUnix, title };
}

describe('GetUserHiddenPostsEndpoint', () => {
  const postHides = { listByHider: jest.fn() };
  const endpoint = new GetUserHiddenPostsEndpoint(postHides as unknown as PostHidesRepository);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns an empty page without a cursor when nothing is hidden', async () => {
    postHides.listByHider.mockResolvedValue([]);

    const page = await endpoint.execute('bob', { limit: 20 });

    expect(page).toEqual({ items: [], cursor: null, hasMore: false });
  });

  it('maps rows and has no next page when exactly `limit` rows exist', async () => {
    postHides.listByHider.mockResolvedValue([row('p2', 1_700_000_200, 'Second'), row('c1', 1_700_000_100)]);

    const page = await endpoint.execute('bob', { limit: 2 });

    expect(postHides.listByHider).toHaveBeenCalledWith('bob', null, 3);
    expect(page).toEqual({
      items: [
        { author: 'alice', permlink: 'p2', title: 'Second', hiddenAt: '2023-11-14T22:16:40.000Z' },
        { author: 'alice', permlink: 'c1', title: null, hiddenAt: '2023-11-14T22:15:00.000Z' },
      ],
      cursor: null,
      hasMore: false,
    });
  });

  it('returns a cursor at the last row of the page when more rows exist', async () => {
    postHides.listByHider.mockResolvedValue([row('p3', 300), row('p2', 200), row('p1', 100)]);

    const page = await endpoint.execute('bob', { limit: 2 });

    expect(page.items.map((item) => item.permlink)).toEqual(['p3', 'p2']);
    expect(page.hasMore).toBe(true);
    expect(decodeFeedCursor(page.cursor ?? '')).toEqual({
      feedAt: 200,
      author: 'alice',
      permlink: 'p2',
    });
  });

  it('continues after the cursor of the previous page', async () => {
    postHides.listByHider.mockResolvedValue([row('p1', 100)]);
    const cursor = encodeFeedCursor({ feedAt: 200, author: 'alice', permlink: 'p2' });

    await endpoint.execute('bob', { limit: 2, cursor });

    expect(postHides.listByHider).toHaveBeenCalledWith(
      'bob',
      { hiddenAtUnix: 200, author: 'alice', permlink: 'p2' },
      3,
    );
  });

  it('returns an empty page for a malformed cursor, without reading', async () => {
    const page = await endpoint.execute('bob', { limit: 20, cursor: '%%%' });

    expect(page).toEqual({ items: [], cursor: null, hasMore: false });
    expect(postHides.listByHider).not.toHaveBeenCalled();
  });
});
