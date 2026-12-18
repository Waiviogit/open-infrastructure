import type {
  AccountsCurrentRepository,
  ModerationRepository,
  ModerationScope,
  UserAccountMutesRepository,
  UserSubscriptionsRepository,
} from '../../repositories';
import type { ModerationScopeResolver } from '../moderation';
import { GetUserProfileEndpoint } from './get-user-profile.endpoint';
import type { HiveAccountsCache } from './hive-accounts.cache';

const GOVERNANCE_SCOPE: ModerationScope = {
  viewer: null,
  muteGroups: [{ muters: ['mod1'], whitelist: [] }],
  hiders: ['mod1'],
};

describe('GetUserProfileEndpoint moderation flags', () => {
  const accounts = { findByName: jest.fn() };
  const subscriptions = { findByFollowerAndFollowing: jest.fn().mockResolvedValue(null) };
  const hiveAccounts = { getAccount: jest.fn().mockResolvedValue(null) };
  const mutes = { muteExists: jest.fn() };
  const moderationScope = { resolve: jest.fn() };
  const moderationRepo = { isAuthorMuted: jest.fn() };

  const endpoint = new GetUserProfileEndpoint(
    accounts as unknown as AccountsCurrentRepository,
    subscriptions as unknown as UserSubscriptionsRepository,
    hiveAccounts as unknown as HiveAccountsCache,
    mutes as unknown as UserAccountMutesRepository,
    moderationScope as unknown as ModerationScopeResolver,
    moderationRepo as unknown as ModerationRepository,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    subscriptions.findByFollowerAndFollowing.mockResolvedValue(null);
    hiveAccounts.getAccount.mockResolvedValue(null);
    accounts.findByName.mockImplementation(async (name: string) => ({
      name,
      alias: null,
      posting_json_metadata: '{}',
      profile_image: null,
      followers_count: 0,
      users_following_count: 0,
      post_count: 0,
      object_reputation: 25,
      wobjects_weight: 0,
    }));
    moderationScope.resolve.mockResolvedValue(GOVERNANCE_SCOPE);
  });

  it('tells a mute by the viewer from a mute by governance moderators', async () => {
    mutes.muteExists.mockImplementation(async (_muter: string, muted: string) => muted === 'spam');
    moderationRepo.isAuthorMuted.mockImplementation(async (author: string) => author === 'alice');

    const spam = await endpoint.execute('spam', 'bob', { objectId: 'gov-h' });
    const alice = await endpoint.execute('alice', 'bob', { objectId: 'gov-h' });

    expect(spam).toMatchObject({ muted_by_viewer: true, muted_by_governance: false });
    expect(alice).toMatchObject({ muted_by_viewer: false, muted_by_governance: true });
    expect(mutes.muteExists).toHaveBeenCalledWith('bob', 'spam');
    expect(moderationScope.resolve).toHaveBeenCalledWith(null, {
      objectId: 'gov-h',
    });
    expect(moderationRepo.isAuthorMuted).toHaveBeenCalledWith('alice', GOVERNANCE_SCOPE);
  });

  it('a guest gets no personal mute and still sees the governance mute', async () => {
    moderationRepo.isAuthorMuted.mockResolvedValue(true);

    const view = await endpoint.execute('alice');

    expect(view).toMatchObject({ muted_by_viewer: false, muted_by_governance: true });
    expect(mutes.muteExists).not.toHaveBeenCalled();
  });
});
