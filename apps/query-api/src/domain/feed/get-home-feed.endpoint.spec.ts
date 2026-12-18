import type { ModerationScope } from '../../repositories';
import { GetHomeFeedEndpoint } from './get-home-feed.endpoint';
import { encodeFeedCursor } from './feed-cursor';
import { buildFeedStoryItemsFromPostPage } from './build-feed-story-items-from-post-page';

jest.mock('./build-feed-story-items-from-post-page', () => ({
  buildFeedStoryItemsFromPostPage: jest.fn().mockResolvedValue([]),
}));

describe('GetHomeFeedEndpoint', () => {
  it('returns empty page when cursor is invalid', async () => {
    const endpoint = new GetHomeFeedEndpoint(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const result = await endpoint.execute(
      { limit: 20, cursor: 'not-a-valid-cursor', currency: 'USD' },
      'en-US',
    );

    expect(result).toEqual({ items: [], cursor: null, hasMore: false });
  });

  it('encodes next cursor when more rows exist', async () => {
    const hubPostsRepo = {
      findMy: jest.fn().mockResolvedValue([
        { author: 'a', permlink: 'p1', feed_at: 100, reblogged_by: null },
        { author: 'b', permlink: 'p2', feed_at: 90, reblogged_by: null },
        { author: 'c', permlink: 'p3', feed_at: 80, reblogged_by: null },
      ]),
      findNew: jest.fn(),
    };
    const scope: ModerationScope = { viewer: 'alice', muteGroups: [], hiders: ['alice'] };
    const moderationScope = { resolve: jest.fn().mockResolvedValue(scope) };
    const endpoint = new GetHomeFeedEndpoint(
      {} as never,
      {} as never,
      moderationScope as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      hubPostsRepo as never,
    );

    const result = await endpoint.execute({ limit: 2, currency: 'USD' }, 'en-US', undefined, 'alice');

    expect(hubPostsRepo.findMy).toHaveBeenCalledWith('alice', scope, null, 3);
    expect(buildFeedStoryItemsFromPostPage).toHaveBeenCalled();
    expect(result.hasMore).toBe(true);
    expect(result.cursor).toBe(
      encodeFeedCursor({ feedAt: 90, author: 'b', permlink: 'p2' }),
    );
  });

  it('loads the global feed for a guest with the governance moderation scope', async () => {
    const hubPostsRepo = {
      findMy: jest.fn(),
      findNew: jest.fn().mockResolvedValue([]),
    };
    const scope: ModerationScope = {
      viewer: null,
      muteGroups: [{ muters: ['mod1'], whitelist: [] }],
      hiders: ['mod1'],
    };
    const moderationScope = { resolve: jest.fn().mockResolvedValue(scope) };
    const endpoint = new GetHomeFeedEndpoint(
      {} as never,
      {} as never,
      moderationScope as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      hubPostsRepo as never,
    );

    await endpoint.execute({ limit: 20, currency: 'USD' }, 'en-US', {
      objectId: 'gov-h',
    });

    expect(moderationScope.resolve).toHaveBeenCalledWith(undefined, {
      objectId: 'gov-h',
    });
    expect(hubPostsRepo.findNew).toHaveBeenCalledWith(scope, null, 21);
    expect(hubPostsRepo.findMy).not.toHaveBeenCalled();
  });
});
