import { DEFAULT_GOVERNANCE_SNAPSHOT } from '@opden-data-layer/objects-domain';
import { Thread } from '@opden-data-layer/odl-db-types';

import { AccountsCurrentRepository } from '../../repositories/accounts-current.repository';
import { ObjectsCoreRepository } from '../../repositories/objects-core.repository';
import { ThreadsRepository } from '../../repositories/threads.repository';
import {
  EMPTY_MODERATION_SCOPE,
  type ModerationScope,
} from '../../repositories/moderation-visibility.sql';

import { encodeFeedCursor } from './feed-cursor';
import { GetObjectThreadsFeedEndpoint } from './get-object-threads-feed.endpoint';
import * as threadFeedHydrator from './thread-feed-hydrator';
import type { GovernanceResolverService } from '../governance';
import type { ModerationScopeResolver } from '../moderation';

jest.mock('./thread-feed-hydrator', () => ({
  hydrateThreadFeedPage: jest.fn(),
}));

const hydrateThreadFeedPageMock = threadFeedHydrator.hydrateThreadFeedPage as jest.MockedFunction<
  typeof threadFeedHydrator.hydrateThreadFeedPage
>;

function threadRow(author: string, permlink: string, created_unix: number): Thread {
  return {
    author,
    permlink,
    parent_author: '',
    parent_permlink: '',
    body: 'body',
    created: '',
    replies: [],
    children: 0,
    depth: 0,
    author_reputation: BigInt(25),
    deleted: false,
    bulk_message: false,
    type: 'ecencythreads',
    hashtags: ['waivio'],
    mentions: [],
    tickers: [],
    links: [],
    images: [],
    threadstorm: false,
    net_rshares: null,
    pending_payout_value: null,
    total_payout_value: null,
    percent_hbd: null,
    cashout_time: null,
    created_unix,
    updated_at_unix: created_unix,
  };
}

const VIEWER_SCOPE: ModerationScope = {
  viewer: 'viewer',
  muteGroups: [{ muters: ['mod1'], whitelist: [] }],
  hiders: ['mod1', 'viewer'],
};

describe('GetObjectThreadsFeedEndpoint', () => {
  let threadsRepo: jest.Mocked<Pick<ThreadsRepository, 'findObjectThreadsFeed'>>;
  let objectsCoreRepo: jest.Mocked<Pick<ObjectsCoreRepository, 'findByObjectIdForPage'>>;
  let accounts: jest.Mocked<Pick<AccountsCurrentRepository, 'findByNames'>>;
  let moderationScope: jest.Mocked<Pick<ModerationScopeResolver, 'resolve'>>;
  let governanceResolver: jest.Mocked<
    Pick<GovernanceResolverService, 'resolveMergedForObjectView'>
  >;
  let endpoint: GetObjectThreadsFeedEndpoint;

  beforeEach(() => {
    threadsRepo = {
      findObjectThreadsFeed: jest.fn().mockResolvedValue([]),
    };
    objectsCoreRepo = {
      findByObjectIdForPage: jest.fn().mockResolvedValue({ object_id: 'waivio', object_type: 'hashtag' }),
    };
    accounts = { findByNames: jest.fn() };
    moderationScope = { resolve: jest.fn().mockResolvedValue(EMPTY_MODERATION_SCOPE) };
    governanceResolver = {
      resolveMergedForObjectView: jest
        .fn()
        .mockResolvedValue({ ...DEFAULT_GOVERNANCE_SNAPSHOT, authors: [] }),
    };
    hydrateThreadFeedPageMock.mockResolvedValue({
      items: [],
      cursor: null,
      hasMore: false,
    });
    endpoint = new GetObjectThreadsFeedEndpoint(
      threadsRepo as unknown as ThreadsRepository,
      objectsCoreRepo as unknown as ObjectsCoreRepository,
      accounts as unknown as AccountsCurrentRepository,
      moderationScope as unknown as ModerationScopeResolver,
      governanceResolver as unknown as GovernanceResolverService,
    );
  });

  it('returns null when object id is empty', async () => {
    await expect(
      endpoint.execute('  ', { limit: 20, sort: 'latest', currency: 'USD' }),
    ).resolves.toBeNull();
  });

  it('returns null when object does not exist', async () => {
    objectsCoreRepo.findByObjectIdForPage.mockResolvedValue(undefined);
    await expect(
      endpoint.execute('missing', { limit: 20, sort: 'latest', currency: 'USD' }),
    ).resolves.toBeNull();
  });

  it('returns empty feed for invalid cursor', async () => {
    const r = await endpoint.execute(
      'waivio',
      { limit: 20, cursor: 'not-a-cursor', sort: 'latest', currency: 'USD' },
    );
    expect(r).toEqual({ items: [], cursor: null, hasMore: false });
    expect(threadsRepo.findObjectThreadsFeed).not.toHaveBeenCalled();
  });

  it('resolves the moderation scope of the viewer and queries by object id', async () => {
    moderationScope.resolve.mockResolvedValue(VIEWER_SCOPE);
    const rows = [threadRow('alice', 't-1', 100)];
    threadsRepo.findObjectThreadsFeed.mockResolvedValue(rows);
    hydrateThreadFeedPageMock.mockResolvedValue({
      items: [{ id: 'alice/t-1' } as never],
      cursor: null,
      hasMore: false,
    });

    await endpoint.execute(
      'waivio',
      { limit: 20, sort: 'latest', currency: 'USD' },
      'viewer',
    );

    expect(moderationScope.resolve).toHaveBeenCalledWith('viewer', undefined);
    expect(threadsRepo.findObjectThreadsFeed).toHaveBeenCalledWith(
      'waivio',
      VIEWER_SCOPE,
      null,
      'latest',
      21,
      undefined,
    );
    expect(hydrateThreadFeedPageMock).toHaveBeenCalledWith(
      expect.objectContaining({ threadsRepo, accounts }),
      rows,
      20,
      'viewer',
    );
  });

  it('passes decoded cursor to repository', async () => {
    const cursor = encodeFeedCursor({ feedAt: 100, author: 'alice', permlink: 't-1' });
    await endpoint.execute(
      'waivio',
      { limit: 10, cursor, sort: 'oldest', currency: 'USD' },
    );
    expect(threadsRepo.findObjectThreadsFeed).toHaveBeenCalledWith(
      'waivio',
      EMPTY_MODERATION_SCOPE,
      { feedAt: 100, author: 'alice', permlink: 't-1' },
      'oldest',
      11,
      undefined,
    );
  });

  it('uses header governance authors as the allowlist and the header moderation scope', async () => {
    governanceResolver.resolveMergedForObjectView.mockResolvedValue({
      ...DEFAULT_GOVERNANCE_SNAPSHOT,
      authors: ['alice'],
    });
    moderationScope.resolve.mockResolvedValue(VIEWER_SCOPE);

    await endpoint.execute(
      'waivio',
      { limit: 20, sort: 'latest', currency: 'USD', authors_only: true },
      'viewer',
      { objectId: 'gov-h' },
    );

    expect(governanceResolver.resolveMergedForObjectView).toHaveBeenCalledWith({
      objectId: 'gov-h',
    });
    expect(moderationScope.resolve).toHaveBeenCalledWith('viewer', {
      objectId: 'gov-h',
    });
    expect(threadsRepo.findObjectThreadsFeed).toHaveBeenCalledWith(
      'waivio',
      VIEWER_SCOPE,
      null,
      'latest',
      21,
      ['alice'],
    );
  });

  it('returns an empty page without querying when authors_only and the allowlist is empty', async () => {
    const r = await endpoint.execute('waivio', {
      limit: 20,
      sort: 'latest',
      currency: 'USD',
      authors_only: true,
    });
    expect(r).toEqual({ items: [], cursor: null, hasMore: false });
    expect(threadsRepo.findObjectThreadsFeed).not.toHaveBeenCalled();
  });
});
