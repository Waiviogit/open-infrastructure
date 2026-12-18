import { HiveClient } from '@opden-data-layer/clients';
import type { HiveContentType } from '@opden-data-layer/clients';

import {
  AccountsCurrentRepository,
  EMPTY_MODERATION_SCOPE,
  type ModerationRepository,
  PostsRepository,
} from '../../repositories';
import type { ModerationScopeResolver } from '../moderation';
import { GetPostDiscussionEndpoint } from './get-post-discussion.endpoint';
import { createPassthroughPostRewardServiceMock } from './post-reward.service.mock';
import type { PostRewardService } from './post-reward.service';

describe('GetPostDiscussionEndpoint', () => {
  const authorProfile = {
    name: 'bob',
    displayName: null,
    avatarUrl: null,
    reputation: 25,
    wobjectsWeight: 0,
  };

  let hiveClient: jest.Mocked<Pick<HiveClient, 'getState' | 'getAccounts'>>;
  let accounts: jest.Mocked<Pick<AccountsCurrentRepository, 'findByNames'>>;
  let postsRepo: jest.Mocked<
    Pick<PostsRepository, 'findViewerRebloggedKeys' | 'findPostsByKeys'>
  >;
  let moderationScope: jest.Mocked<Pick<ModerationScopeResolver, 'resolve'>>;
  let moderationRepo: jest.Mocked<Pick<ModerationRepository, 'isBlocked' | 'findBlockedKeys'>>;
  const postRewardService = createPassthroughPostRewardServiceMock();

  beforeEach(() => {
    hiveClient = {
      getState: jest.fn(),
      getAccounts: jest.fn().mockResolvedValue([]),
    };
    accounts = {
      findByNames: jest.fn().mockResolvedValue([]),
    };
    postsRepo = {
      findViewerRebloggedKeys: jest.fn().mockResolvedValue(new Set()),
      findPostsByKeys: jest.fn().mockResolvedValue([]),
    };
    moderationScope = { resolve: jest.fn().mockResolvedValue(EMPTY_MODERATION_SCOPE) };
    moderationRepo = {
      isBlocked: jest.fn().mockResolvedValue(false),
      findBlockedKeys: jest.fn().mockResolvedValue(new Set<string>()),
    };
  });

  function createEndpoint(): GetPostDiscussionEndpoint {
    return new GetPostDiscussionEndpoint(
      hiveClient as unknown as HiveClient,
      accounts as unknown as AccountsCurrentRepository,
      postsRepo as unknown as PostsRepository,
      postRewardService as unknown as PostRewardService,
      moderationScope as unknown as ModerationScopeResolver,
      moderationRepo as unknown as ModerationRepository,
    );
  }

  function comment(author: string, permlink: string, depth: number, replies: string[] = []) {
    return {
      author,
      permlink,
      depth: String(depth),
      body: 'text',
      created: '2024-01-01T00:00:00',
      reblogged_users: [],
      active_votes: [],
      replies,
    } as unknown as HiveContentType;
  }

  it('is not found when the root post is moderated, without reading Hive', async () => {
    const scope = {
      viewer: null,
      muteGroups: [{ muters: ['mod1'], whitelist: [] }],
      hiders: ['mod1'],
    };
    moderationScope.resolve.mockResolvedValue(scope);
    moderationRepo.isBlocked.mockResolvedValue(true);

    const result = await createEndpoint().execute(
      'alice',
      'post',
      undefined,
      'USD',
      { objectId: 'gov-h' },
    );

    expect(result).toBeNull();
    expect(moderationScope.resolve).toHaveBeenCalledWith(undefined, {
      objectId: 'gov-h',
    });
    expect(moderationRepo.isBlocked).toHaveBeenCalledWith('alice', 'post', scope);
    expect(hiveClient.getState).not.toHaveBeenCalled();
  });

  it('drops a moderated comment together with its replies', async () => {
    hiveClient.getState.mockResolvedValue({
      content: {
        'alice/post': comment('alice', 'post', 0, ['spam/c1', 'carol/d1']),
        'spam/c1': comment('spam', 'c1', 1, ['bob/c2']),
        'bob/c2': comment('bob', 'c2', 2),
        'carol/d1': comment('carol', 'd1', 1),
      },
    });
    moderationRepo.findBlockedKeys.mockResolvedValue(new Set(['spam/c1']));

    const result = await createEndpoint().execute('alice', 'post', 'viewer');

    expect(result?.rootCommentIds).toEqual(['carol/d1']);
    expect(Object.keys(result?.comments ?? {})).toEqual(['carol/d1']);
    expect(result?.childrenById).toEqual({ 'alice/post': ['carol/d1'] });
  });

  it('returns null when root post is missing from discussion', async () => {
    hiveClient.getState.mockResolvedValue({ content: {} });
    expect(await createEndpoint().execute('alice', 'post')).toBeNull();
  });

  it('maps depth-1 comments and rebloggedByViewer', async () => {
    const content: Record<string, HiveContentType> = {
      'alice/post': {
        author: 'alice',
        permlink: 'post',
        depth: '0',
        reblogged_users: ['viewer'],
        replies: ['bob/c1'],
      } as unknown as HiveContentType,
      'bob/c1': {
        author: 'bob',
        permlink: 'c1',
        depth: '1',
        body: 'hello',
        created: '2024-01-01T00:00:00',
        reblogged_users: [],
        active_votes: [],
      } as unknown as HiveContentType,
    };
    hiveClient.getState.mockResolvedValue({ content });
    accounts.findByNames.mockResolvedValue([]);

    const result = await createEndpoint().execute('alice', 'post', 'viewer');
    expect(result?.rootCommentIds).toEqual(['bob/c1']);
    expect(result?.comments['bob/c1']?.author).toBe('bob');
    expect(result?.rebloggedByViewer).toBe(true);
    expect(result?.rebloggedUsers).toEqual(['viewer']);
  });

  it('keeps full comment body (not feed excerpt truncation)', async () => {
    const longBody = 'x'.repeat(500);
    const content: Record<string, HiveContentType> = {
      'alice/post': {
        author: 'alice',
        permlink: 'post',
        depth: '0',
        reblogged_users: [],
        replies: ['bob/c1'],
      } as unknown as HiveContentType,
      'bob/c1': {
        author: 'bob',
        permlink: 'c1',
        depth: '1',
        body: longBody,
        created: '2024-01-01T00:00:00',
        reblogged_users: [],
        active_votes: [],
      } as unknown as HiveContentType,
    };
    hiveClient.getState.mockResolvedValue({ content });

    const comment = await createEndpoint().execute('alice', 'post');
    expect(comment?.comments['bob/c1']?.body).toBe(longBody);
    expect(comment?.comments['bob/c1']?.excerpt.length).toBeLessThan(longBody.length);
  });
});
