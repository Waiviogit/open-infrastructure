import type { AccountsCurrentRepository, UserAccountMutesRepository } from '../../repositories';
import { GetUserMutedAccountsEndpoint } from './get-user-muted-accounts.endpoint';

describe('GetUserMutedAccountsEndpoint', () => {
  const mutes = { listMutedByMuter: jest.fn() };
  const accounts = { findByNames: jest.fn() };
  const endpoint = new GetUserMutedAccountsEndpoint(
    mutes as unknown as UserAccountMutesRepository,
    accounts as unknown as AccountsCurrentRepository,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    accounts.findByNames.mockResolvedValue([]);
  });

  it('returns muted accounts with avatars and a cursor at the last name when more exist', async () => {
    mutes.listMutedByMuter.mockResolvedValue(['alice', 'spam', 'zed']);
    accounts.findByNames.mockResolvedValue([
      { name: 'alice', profile_image: 'https://img.example/alice.png' },
    ]);

    const page = await endpoint.execute('bob', { limit: 2 });

    expect(mutes.listMutedByMuter).toHaveBeenCalledWith('bob', null, 3);
    expect(page).toEqual({
      items: [
        { name: 'alice', avatarUrl: 'https://img.example/alice.png' },
        { name: 'spam', avatarUrl: null },
      ],
      cursor: 'spam',
      hasMore: true,
    });
  });

  it('continues after the cursor and ends without one on the last page', async () => {
    mutes.listMutedByMuter.mockResolvedValue(['zed']);

    const page = await endpoint.execute('bob', { limit: 2, cursor: 'spam' });

    expect(mutes.listMutedByMuter).toHaveBeenCalledWith('bob', 'spam', 3);
    expect(page).toEqual({ items: [{ name: 'zed', avatarUrl: null }], cursor: null, hasMore: false });
  });

  it('returns an empty page for a cursor that is not an account name, without reading', async () => {
    const page = await endpoint.execute('bob', { limit: 2, cursor: "x'; DROP" });

    expect(page).toEqual({ items: [], cursor: null, hasMore: false });
    expect(mutes.listMutedByMuter).not.toHaveBeenCalled();
  });
});
