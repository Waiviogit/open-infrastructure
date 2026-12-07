import type { HiveEngineClient } from '@opden-data-layer/clients';

import type { UserObjectPowersRepository } from '../../repositories';
import { UserObjectPowersEnsureService } from './user-object-powers-ensure.service';

const BALANCE = { stake: '10.5', delegationsIn: '2' };

function setup(existing: unknown = null) {
  const repo = {
    findByAccount: jest.fn().mockResolvedValue(existing),
    create: jest.fn().mockResolvedValue(undefined),
  };
  const hiveEngine = {
    findOneTokenBalance: jest.fn().mockResolvedValue(BALANCE),
  };
  const service = new UserObjectPowersEnsureService(
    repo as unknown as UserObjectPowersRepository,
    hiveEngine as unknown as HiveEngineClient,
  );
  return { service, repo, hiveEngine };
}

describe('UserObjectPowersEnsureService', () => {
  it('creates a row with stake + delegationsIn for a new account', async () => {
    const { service, repo } = setup();

    await service.ensure(' alice ');

    expect(repo.create).toHaveBeenCalledWith('alice', 12.5);
  });

  it('skips an account that already has a row', async () => {
    const { service, repo, hiveEngine } = setup({ account: 'alice' });

    await service.ensure('alice');

    expect(hiveEngine.findOneTokenBalance).not.toHaveBeenCalled();
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('runs one lookup and one insert for concurrent calls of one account', async () => {
    const { service, repo, hiveEngine } = setup();

    await expect(
      Promise.all([
        service.ensure('alice'),
        service.ensure('alice'),
        service.ensure('alice'),
      ]),
    ).resolves.toEqual([undefined, undefined, undefined]);

    expect(repo.findByAccount).toHaveBeenCalledTimes(1);
    expect(hiveEngine.findOneTokenBalance).toHaveBeenCalledTimes(1);
    expect(repo.create).toHaveBeenCalledTimes(1);
  });

  it('keeps accounts apart and checks again after a call finished', async () => {
    const { service, repo } = setup();

    await Promise.all([service.ensure('alice'), service.ensure('bob')]);
    await service.ensure('alice');

    expect(repo.create.mock.calls.map(([account]) => account)).toEqual([
      'alice',
      'bob',
      'alice',
    ]);
  });

  it('lets the next call retry after a failed one', async () => {
    const { service, repo, hiveEngine } = setup();
    hiveEngine.findOneTokenBalance.mockRejectedValueOnce(new Error('down'));

    await expect(service.ensure('alice')).rejects.toThrow('down');
    await service.ensure('alice');

    expect(repo.create).toHaveBeenCalledTimes(1);
  });
});
