import { ConfigService } from '@nestjs/config';
import {
  DEFAULT_GOVERNANCE_SNAPSHOT,
  ObjectViewService,
  type GovernanceSnapshot,
  type ResolvedObjectView,
  type ResolvedUpdate,
} from '@opden-data-layer/objects-domain';
import { AggregatedObjectRepository, UserAccountMutesRepository } from '../../repositories';
import {
  GovernanceResolverService,
  type GovernanceMuteGroup,
  type ResolvedGovernance,
} from './governance-resolver.service';

function resolved(
  snapshot: Partial<GovernanceSnapshot>,
  muteGroup: GovernanceMuteGroup = { muters: [], whitelist: [] },
): ResolvedGovernance {
  return { snapshot: { ...DEFAULT_GOVERNANCE_SNAPSHOT, ...snapshot }, muteGroup };
}

describe('GovernanceResolverService.resolveMergedForObjectView', () => {
  function createService(configGet: Record<string, string>) {
    const config = {
      get: jest.fn((key: string) => configGet[key] ?? ''),
    } as unknown as ConfigService;
    const mutesRepo = {
      listMutedForMuters: jest.fn().mockResolvedValue([]),
    } as unknown as UserAccountMutesRepository;
    const service = new GovernanceResolverService(
      {} as AggregatedObjectRepository,
      {} as ObjectViewService,
      config,
      mutesRepo,
    );
    return { service, config };
  }

  it('returns DEFAULT without calling resolve when config id and header are empty', async () => {
    const { service } = createService({});
    const resolveSpy = jest.spyOn(service, 'resolveWithMuteGroup').mockResolvedValue(resolved({}));

    const result = await service.resolveMergedForObjectView(undefined);

    expect(result).toEqual(DEFAULT_GOVERNANCE_SNAPSHOT);
    expect(resolveSpy).not.toHaveBeenCalled();
  });

  it('resolves config id only when header is absent', async () => {
    const custom = { ...DEFAULT_GOVERNANCE_SNAPSHOT, admins: ['p'] };
    const { service } = createService({ 'governance.objectId': 'gov-cfg' });
    const resolveSpy = jest.spyOn(service, 'resolveWithMuteGroup').mockResolvedValue(resolved(custom));

    const result = await service.resolveMergedForObjectView(undefined);

    expect(resolveSpy).toHaveBeenCalledTimes(1);
    expect(resolveSpy).toHaveBeenCalledWith('gov-cfg');
    expect(result).toEqual(custom);
  });

  it('merges header and config snapshots when both ids are set', async () => {
    const { service } = createService({ 'governance.objectId': 'gov-cfg' });
    const resolveSpy = jest
      .spyOn(service, 'resolveWithMuteGroup')
      .mockImplementation(async (id: string) => {
        if (id === 'gov-cfg') {
          return resolved({ admins: ['base'] });
        }
        if (id === 'gov-hdr') {
          return resolved({ admins: ['hdr'] });
        }
        return resolved({});
      });

    const result = await service.resolveMergedForObjectView({
      objectId: 'gov-hdr',
    });

    expect(resolveSpy).toHaveBeenCalledTimes(2);
    expect(resolveSpy).toHaveBeenCalledWith('gov-cfg');
    expect(resolveSpy).toHaveBeenCalledWith('gov-hdr');
    expect(result.admins).toEqual(['base', 'hdr']);
  });

  it('returns cached snapshot on second call within TTL', async () => {
    const { service } = createService({ 'governance.objectId': 'gov-cfg' });
    const custom = { ...DEFAULT_GOVERNANCE_SNAPSHOT, admins: ['p'] };
    const resolveSpy = jest.spyOn(service, 'resolveWithMuteGroup').mockResolvedValue(resolved(custom));

    await service.resolveMergedForObjectView(undefined);
    await service.resolveMergedForObjectView(undefined);

    expect(resolveSpy).toHaveBeenCalledTimes(1);
  });

  it('adds the overlay admin to admins without changing other lists', async () => {
    const { service } = createService({ 'governance.objectId': 'gov-cfg' });
    jest
      .spyOn(service, 'resolveWithMuteGroup')
      .mockResolvedValue(
        resolved({ admins: ['base'], trusted: ['t1'], moderators: ['m1'] }),
      );

    const result = await service.resolveMergedForObjectView({ admin: 'alice' });

    expect(result.admins).toEqual(['base', 'alice']);
    expect(result.trusted).toEqual(['t1']);
    expect(result.moderators).toEqual(['m1']);
  });

  it('applies the overlay admin when no platform governance is configured', async () => {
    const { service } = createService({});
    const resolveSpy = jest.spyOn(service, 'resolveWithMuteGroup');

    const result = await service.resolveMergedForObjectView({ admin: 'alice' });

    expect(result.admins).toEqual(['alice']);
    expect(resolveSpy).not.toHaveBeenCalled();
  });

  it('shares one cached resolve across admins and never leaks an admin into the cache', async () => {
    const { service } = createService({ 'governance.objectId': 'gov-cfg' });
    const resolveSpy = jest
      .spyOn(service, 'resolveWithMuteGroup')
      .mockResolvedValue(resolved({ admins: ['base'] }));

    const asAlice = await service.resolveMergedForObjectView({
      admin: 'alice',
    });
    const asBob = await service.resolveMergedForObjectView({ admin: 'bob' });
    const plain = await service.resolveMergedForObjectView(undefined);

    expect(resolveSpy).toHaveBeenCalledTimes(1);
    expect(asAlice.admins).toEqual(['base', 'alice']);
    expect(asBob.admins).toEqual(['base', 'bob']);
    expect(plain.admins).toEqual(['base']);
  });
});

describe('GovernanceResolverService.resolveMuteGroups', () => {
  function createService(configGet: Record<string, string>) {
    const config = {
      get: jest.fn((key: string) => configGet[key] ?? ''),
    } as unknown as ConfigService;
    return new GovernanceResolverService(
      {} as AggregatedObjectRepository,
      {} as ObjectViewService,
      config,
      { listMutedForMuters: jest.fn().mockResolvedValue([]) } as unknown as UserAccountMutesRepository,
    );
  }

  it('returns no group when platform governance is not configured', async () => {
    const service = createService({});

    await expect(service.resolveMuteGroups(undefined)).resolves.toEqual([]);
  });

  it('keeps the platform and the header group apart, each with its own whitelist', async () => {
    const service = createService({ 'governance.objectId': 'gov-cfg' });
    jest.spyOn(service, 'resolveWithMuteGroup').mockImplementation(async (id: string) =>
      id === 'gov-cfg'
        ? resolved({}, { muters: ['mod1'], whitelist: [] })
        : resolved({}, { muters: ['mod2'], whitelist: ['vip'] }),
    );

    await expect(
      service.resolveMuteGroups({ objectId: 'gov-hdr' }),
    ).resolves.toEqual([
      { muters: ['mod1'], whitelist: [] },
      { muters: ['mod2'], whitelist: ['vip'] },
    ]);
  });

  it('drops a governance object that has no moderators', async () => {
    const service = createService({ 'governance.objectId': 'gov-cfg' });
    jest.spyOn(service, 'resolveWithMuteGroup').mockImplementation(async (id: string) =>
      id === 'gov-cfg'
        ? resolved({}, { muters: [], whitelist: ['vip'] })
        : resolved({}, { muters: ['mod2'], whitelist: [] }),
    );

    await expect(
      service.resolveMuteGroups({ objectId: 'gov-hdr' }),
    ).resolves.toEqual([{ muters: ['mod2'], whitelist: [] }]);
  });
  it('ignores the overlay admin', async () => {
    const service = createService({ 'governance.objectId': 'gov-cfg' });
    jest
      .spyOn(service, 'resolveWithMuteGroup')
      .mockResolvedValue(resolved({}, { muters: ['mod1'], whitelist: [] }));

    await expect(
      service.resolveMuteGroups({ admin: 'alice' }),
    ).resolves.toEqual([{ muters: ['mod1'], whitelist: [] }]);
  });
});

describe('GovernanceResolverService.resolveWithMuteGroup', () => {
  function textUpdates(updateType: string, values: string[]): ResolvedUpdate[] {
    return values.map((value, index) => ({
      update_id: `${updateType}-${index}`,
      update_type: updateType,
      creator: 'owner',
      locale: null,
      created_at_unix: 1,
      event_seq: BigInt(1),
      value_text: value,
      value_geo: null,
      value_json: null,
      validity_status: 'VALID',
      validity_tier: 'baseline',
      decisive_vote_event_seq: null,
      approve_percent: 100,
      field_weight: null,
      rank_score: null,
      rank_context: null,
      rank_decisive_event_seq: null,
    }));
  }

  function governanceView(
    objectId: string,
    lists: { moderators?: string[]; whitelist?: string[] },
    inheritsFrom: { object_id: string; scope: string[] }[] = [],
  ): ResolvedObjectView {
    const inheritUpdates = inheritsFrom.map((entry, index) => ({
      ...textUpdates('inheritsFrom', [''])[0]!,
      update_id: `inheritsFrom-${index}`,
      value_text: null,
      value_json: entry,
    }));
    return {
      object_id: objectId,
      object_type: 'governance',
      creator: 'owner',
      weight: null,
      meta_group_id: null,
      status: 'active',
      canonical: null,
      fields: {
        moderators: {
          update_type: 'moderators',
          cardinality: 'multi',
          values: textUpdates('moderators', lists.moderators ?? []),
        },
        whitelist: {
          update_type: 'whitelist',
          cardinality: 'multi',
          values: textUpdates('whitelist', lists.whitelist ?? []),
        },
        inheritsFrom: { update_type: 'inheritsFrom', cardinality: 'multi', values: inheritUpdates },
      },
    } as ResolvedObjectView;
  }

  function createService(views: Record<string, ResolvedObjectView>) {
    const aggregatedObjectRepo = {
      loadByObjectIds: jest.fn(async (ids: string[]) => ({
        objects: ids
          .filter((id) => views[id] !== undefined)
          .map((id) => ({
            core: { object_id: id, object_type: 'governance', creator: 'owner' },
            updates: [],
            validity_votes: [],
          })),
        voterWaivPowers: new Map<string, number>(),
      })),
    } as unknown as AggregatedObjectRepository;
    const objectViewService = {
      resolve: jest.fn((objects: { core: { object_id: string } }[]) =>
        objects.map((o) => views[o.core.object_id]),
      ),
    } as unknown as ObjectViewService;
    return new GovernanceResolverService(
      aggregatedObjectRepo,
      objectViewService,
      { get: jest.fn().mockReturnValue('') } as unknown as ConfigService,
      { listMutedForMuters: jest.fn().mockResolvedValue([]) } as unknown as UserAccountMutesRepository,
    );
  }

  it('counts moderators of an object inherited with the muted scope as muters', async () => {
    const service = createService({
      root: governanceView('root', { moderators: ['mod1'] }, [
        { object_id: 'child', scope: ['muted'] },
      ]),
      child: governanceView('child', { moderators: ['mod2'] }),
    });

    const { muteGroup, snapshot } = await service.resolveWithMuteGroup('root');

    expect([...muteGroup.muters].sort()).toEqual(['mod1', 'mod2']);
    expect(snapshot.moderators).toEqual(['mod1']);
  });

  it('ignores moderators of an object inherited without the muted scope', async () => {
    const service = createService({
      root: governanceView('root', { moderators: ['mod1'] }, [
        { object_id: 'child', scope: ['trusted'] },
      ]),
      child: governanceView('child', { moderators: ['mod2'] }),
    });

    const { muteGroup } = await service.resolveWithMuteGroup('root');

    expect(muteGroup.muters).toEqual(['mod1']);
  });

  it('counts moderators inherited with the moderators scope and carries the whitelist', async () => {
    const service = createService({
      root: governanceView('root', { moderators: ['mod1'], whitelist: ['vip'] }, [
        { object_id: 'child', scope: ['moderators'] },
      ]),
      child: governanceView('child', { moderators: ['mod2'] }),
    });

    const { muteGroup } = await service.resolveWithMuteGroup('root');

    expect([...muteGroup.muters].sort()).toEqual(['mod1', 'mod2']);
    expect(muteGroup.whitelist).toEqual(['vip']);
  });

  it('returns an empty group for an object that is not governance', async () => {
    const service = createService({});

    const { muteGroup } = await service.resolveWithMuteGroup('missing');

    expect(muteGroup).toEqual({ muters: [], whitelist: [] });
  });
});
