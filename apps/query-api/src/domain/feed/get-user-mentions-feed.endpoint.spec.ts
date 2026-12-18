import { AccountsCurrentRepository } from '../../repositories/accounts-current.repository';
import { PostsRepository, type FeedBranchRow } from '../../repositories/posts.repository';
import {
  EMPTY_MODERATION_SCOPE,
  type ModerationScope,
} from '../../repositories/moderation-visibility.sql';
import type { ModerationScopeResolver } from '../moderation';
import { GetUserMentionsFeedEndpoint } from './get-user-mentions-feed.endpoint';
import type { FeedStoryItemDto } from './feed-story-dtos';
import { createPassthroughPostRewardServiceMock } from './post-reward.service.mock';
import type { PostRewardService } from './post-reward.service';
import { AccountCurrent } from '@opden-data-layer/odl-db-types';

jest.mock('./build-feed-story-items-from-post-page', () => ({
  buildFeedStoryItemsFromPostPage: jest.fn(),
}));

import { buildFeedStoryItemsFromPostPage } from './build-feed-story-items-from-post-page';

const mockBuild = buildFeedStoryItemsFromPostPage as jest.MockedFunction<
  typeof buildFeedStoryItemsFromPostPage
>;

function minimalAccount(name: string): AccountCurrent {
  return {
    name,
    alias: null,
    posting_json_metadata: '{}',
    profile_image: null,
    followers_count: 0,
    users_following_count: 0,
    post_count: 0,
    object_reputation: 25,
  } as AccountCurrent;
}

describe('GetUserMentionsFeedEndpoint', () => {
  let accounts: jest.Mocked<Pick<AccountsCurrentRepository, 'findByName'>>;
  let postsRepo: jest.Mocked<
    Pick<PostsRepository, 'findMentionsFeed' | 'findPostsByKeys'>
  >;
  let moderationScope: jest.Mocked<Pick<ModerationScopeResolver, 'resolve'>>;
  let endpoint: GetUserMentionsFeedEndpoint;

  const noopAggregated = {} as never;
  const noopObjectView = {} as never;
  const noopGovernance = {} as never;
  const noopProjection = {} as never;

  beforeEach(() => {
    accounts = { findByName: jest.fn() };
    postsRepo = {
      findMentionsFeed: jest.fn(),
      findPostsByKeys: jest.fn(),
    };
    moderationScope = { resolve: jest.fn().mockResolvedValue(EMPTY_MODERATION_SCOPE) };
    mockBuild.mockResolvedValue([
      {
        id: 'bob/p1',
        author: 'bob',
        permlink: 'p1',
        parentAuthor: '',
        title: '',
        excerpt: '',
        createdAt: new Date(0).toISOString(),
        feedAt: new Date(0).toISOString(),
        rebloggedBy: null,
        rebloggedByViewer: false,
        isNsfw: false,
        category: null,
        children: 0,
        pendingPayout: '',
        totalPayout: '',
        netRshares: '0',
        thumbnailUrl: null,
        videoThumbnailUrl: null,
        videoEmbedUrl: null,
        authorProfile: {
          name: 'bob',
          displayName: null,
          avatarUrl: null,
          reputation: 0,
          wobjectsWeight: 0,
        },
        objects: [],
        votes: { totalCount: 0, previewVoters: [], voted: false },
        reward: null,
        waivRewardEligible: false,
      } satisfies FeedStoryItemDto,
    ]);

    endpoint = new GetUserMentionsFeedEndpoint(
      postsRepo as unknown as PostsRepository,
      accounts as unknown as AccountsCurrentRepository,
      moderationScope as unknown as ModerationScopeResolver,
      noopAggregated,
      noopObjectView,
      noopGovernance,
      noopProjection,
      createPassthroughPostRewardServiceMock() as unknown as PostRewardService,
    );
  });

  it('returns null when profile account is missing', async () => {
    accounts.findByName.mockResolvedValue(undefined);
    const r = await endpoint.execute(
      'alice',
      { limit: 20, currency: 'USD', object_ids: [] },
      'en',
      undefined,
      undefined,
    );
    expect(r).toBeNull();
    expect(postsRepo.findMentionsFeed).not.toHaveBeenCalled();
  });

  it('passes the moderation scope of the viewer and governance header to findMentionsFeed', async () => {
    accounts.findByName.mockResolvedValue(minimalAccount('alice'));
    const scope: ModerationScope = {
      viewer: 'viewer1',
      muteGroups: [{ muters: ['mod1'], whitelist: [] }],
      hiders: ['mod1', 'viewer1'],
    };
    moderationScope.resolve.mockResolvedValue(scope);
    const row: FeedBranchRow = {
      author: 'bob',
      permlink: 'p1',
      feed_at: 100,
      reblogged_by: null,
    };
    postsRepo.findMentionsFeed.mockResolvedValue([row]);

    const r = await endpoint.execute(
      'alice',
      { limit: 20, currency: 'USD', object_ids: [] },
      'en',
      { objectId: 'gov-h' },
      'viewer1',
    );
    expect(r).not.toBeNull();
    expect(moderationScope.resolve).toHaveBeenCalledWith('viewer1', {
      objectId: 'gov-h',
    });
    expect(postsRepo.findMentionsFeed).toHaveBeenCalledWith('alice', scope, null, 21);
    expect(r?.items).toHaveLength(1);
    expect(r?.items[0].author).toBe('bob');
  });

  it('returns an empty page when no mention is visible', async () => {
    accounts.findByName.mockResolvedValue(minimalAccount('alice'));
    postsRepo.findMentionsFeed.mockResolvedValue([]);

    const r = await endpoint.execute(
      'alice',
      { limit: 20, currency: 'USD', object_ids: [] },
      'en',
      undefined,
      undefined,
    );

    expect(r).toEqual({ items: [], cursor: null, hasMore: false });
  });
});
