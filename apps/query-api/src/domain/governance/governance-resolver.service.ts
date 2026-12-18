import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OBJECT_TYPES } from '@opden-data-layer/core';
import type { AggregatedObject } from '@opden-data-layer/objects-domain';
import {
  DEFAULT_GOVERNANCE_SNAPSHOT,
  ObjectViewService,
  type GovernanceScope,
  type GovernanceSnapshot,
} from '@opden-data-layer/objects-domain';
import { AggregatedObjectRepository, UserAccountMutesRepository } from '../../repositories';
import { assembleSnapshot } from './assemble-snapshot';
import { GOVERNANCE_SNAPSHOT_CACHE_TTL_SEC } from '../../constants/cache.constants';
import { GOVERNANCE_UPDATE_TYPES } from './governance.constants';
import type { GovernanceOverlay } from './governance-overlay';
import { mergeGovernanceSnapshots } from './merge-governance-snapshots';
import { withGovernanceAdmin } from './with-governance-admin';

/**
 * Accounts whose Hive mutes and post hides apply app-wide under one governance object,
 * with the accounts that object exempts from those mutes.
 * @see docs/spec/content-moderation.md
 */
export interface GovernanceMuteGroup {
  muters: string[];
  whitelist: string[];
}

export interface ResolvedGovernance {
  snapshot: GovernanceSnapshot;
  muteGroup: GovernanceMuteGroup;
}

const EMPTY_RESOLVED_GOVERNANCE: ResolvedGovernance = {
  snapshot: DEFAULT_GOVERNANCE_SNAPSHOT,
  muteGroup: { muters: [], whitelist: [] },
};

type CachedGovernance = {
  snapshot: GovernanceSnapshot;
  muteGroups: GovernanceMuteGroup[];
  expiresAt: number;
};

@Injectable()
export class GovernanceResolverService {
  private readonly logger = new Logger(GovernanceResolverService.name);
  private readonly snapshotCache = new Map<string, CachedGovernance>();

  constructor(
    private readonly aggregatedObjectRepo: AggregatedObjectRepository,
    private readonly objectViewService: ObjectViewService,
    private readonly config: ConfigService,
    private readonly userAccountMutesRepo: UserAccountMutesRepository,
  ) {}

  async resolve(objectId: string): Promise<GovernanceSnapshot> {
    return (await this.resolveWithMuteGroup(objectId)).snapshot;
  }

  /**
   * Resolved snapshot plus the muter accounts behind its `muted` list: the merged `moderators`
   * and the moderators of every object inherited with the `muted` scope.
   */
  async resolveWithMuteGroup(objectId: string): Promise<ResolvedGovernance> {
    const { objects, voterWaivPowers } = await this.aggregatedObjectRepo.loadByObjectIds([objectId], {
      includeRankVoteProjection: false,
    });
    const root = objects[0];
    if (!root || root.core.object_type !== OBJECT_TYPES.GOVERNANCE) {
      return EMPTY_RESOLVED_GOVERNANCE;
    }

    const rootView = this.resolveFilteredView(root, voterWaivPowers);
    const snapshot = assembleSnapshot(rootView);
    const inheritedMuters: string[] = [];

    const inheritedIds = uniqueIds(snapshot.inherits_from.map((e) => e.object_id));
    if (inheritedIds.length > 0) {
      const { objects: inheritedRows } = await this.aggregatedObjectRepo.loadByObjectIds(inheritedIds, {
        includeRankVoteProjection: false,
      });
      const byId = new Map(inheritedRows.map((o) => [o.core.object_id, o]));

      for (const entry of snapshot.inherits_from) {
        const childAgg = byId.get(entry.object_id);
        if (!childAgg || childAgg.core.object_type !== OBJECT_TYPES.GOVERNANCE) {
          this.logger.warn(
            `governance resolve: inherits_from target '${entry.object_id}' missing or not governance; skipping`,
          );
          continue;
        }
        const childView = this.resolveFilteredView(childAgg, voterWaivPowers);
        const childSnap = assembleSnapshot(childView);
        await this.applyModeratorMutes(childSnap);
        if (entry.scope.includes('muted')) {
          inheritedMuters.push(...childSnap.moderators);
        }
        mergeInheritedScopes(snapshot, childSnap, entry.scope);
      }
    }

    await this.applyModeratorMutes(snapshot);
    applyWhitelistToMuted(snapshot);
    return {
      snapshot,
      muteGroup: {
        muters: dedupeStrings([...snapshot.moderators, ...inheritedMuters]),
        whitelist: [...snapshot.whitelist],
      },
    };
  }

  /**
   * Resolves platform governance from config, merges the overlay governance object when set and
   * adds the overlay admin to `admins`.
   * @see docs/apps/query-api/spec/governance-headers.md
   */
  async resolveMergedForObjectView(
    overlay?: GovernanceOverlay,
  ): Promise<GovernanceSnapshot> {
    const { snapshot } = await this.resolveMergedCached(overlay?.objectId);
    return withGovernanceAdmin(snapshot, overlay?.admin);
  }

  /**
   * Mute groups of the platform governance and, when given, the overlay governance object.
   * Each group keeps its own whitelist, the same way the merged `muted` list is built.
   * The overlay admin is a data-curation role and never changes mute groups.
   */
  async resolveMuteGroups(
    overlay?: GovernanceOverlay,
  ): Promise<GovernanceMuteGroup[]> {
    return (await this.resolveMergedCached(overlay?.objectId)).muteGroups;
  }

  private async resolveMergedCached(optionalHeaderObjectId?: string): Promise<CachedGovernance> {
    const governanceObjectId = (this.config.get<string>('governance.objectId') ?? '').trim();
    const headerId = optionalHeaderObjectId?.trim() ?? '';
    const cacheKey = `${governanceObjectId}\0${headerId}`;
    const now = Date.now();
    const cached = this.snapshotCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached;
    }

    const base =
      governanceObjectId.length > 0
        ? await this.resolveWithMuteGroup(governanceObjectId)
        : EMPTY_RESOLVED_GOVERNANCE;
    const overlay = headerId.length === 0 ? null : await this.resolveWithMuteGroup(headerId);

    const entry: CachedGovernance = {
      snapshot: overlay ? mergeGovernanceSnapshots(overlay.snapshot, base.snapshot) : base.snapshot,
      muteGroups: [base.muteGroup, ...(overlay ? [overlay.muteGroup] : [])].filter(
        (group) => group.muters.length > 0,
      ),
      expiresAt: now + GOVERNANCE_SNAPSHOT_CACHE_TTL_SEC * 1000,
    };
    this.snapshotCache.set(cacheKey, entry);
    return entry;
  }

  private resolveFilteredView(agg: AggregatedObject, voterWaivPowers: Map<string, number>) {
    const creator = agg.core.creator;
    const filtered: AggregatedObject = {
      ...agg,
      updates: agg.updates.filter((u) => u.creator === creator),
      validity_votes: agg.validity_votes.filter((v) => v.voter === creator),
    };
    const [view] = this.objectViewService.resolve([filtered], voterWaivPowers, {
      update_types: GOVERNANCE_UPDATE_TYPES,
      governance: DEFAULT_GOVERNANCE_SNAPSHOT,
    });
    return view;
  }

  private async loadMutesForModerators(moderators: string[]): Promise<string[]> {
    return this.userAccountMutesRepo.listMutedForMuters(moderators);
  }

  private async applyModeratorMutes(snapshot: GovernanceSnapshot): Promise<void> {
    const fromModerators = await this.loadMutesForModerators(snapshot.moderators);
    snapshot.muted = dedupeStrings([...snapshot.muted, ...fromModerators]);
  }
}

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids)];
}

function dedupeStrings(values: string[]): string[] {
  return [...new Set(values)];
}

function mergeInheritedScopes(
  root: GovernanceSnapshot,
  child: GovernanceSnapshot,
  scopes: GovernanceScope[],
): void {
  for (const scope of scopes) {
    switch (scope) {
      case 'admins':
        root.admins = dedupeStrings([...root.admins, ...child.admins]);
        break;
      case 'trusted':
        root.trusted = dedupeStrings([...root.trusted, ...child.trusted]);
        break;
      case 'moderators':
        root.moderators = dedupeStrings([...root.moderators, ...child.moderators]);
        break;
      case 'authorities':
        root.authorities = dedupeStrings([...root.authorities, ...child.authorities]);
        break;
      case 'authors':
        root.authors = dedupeStrings([...root.authors, ...child.authors]);
        break;
      case 'restricted':
        root.restricted = dedupeStrings([...root.restricted, ...child.restricted]);
        break;
      case 'banned':
        root.banned = dedupeStrings([...root.banned, ...child.banned]);
        break;
      case 'whitelist':
        root.whitelist = dedupeStrings([...root.whitelist, ...child.whitelist]);
        break;
      case 'muted':
        root.muted = dedupeStrings([...root.muted, ...child.muted]);
        break;
      case 'validityCutoff':
        root.validity_cutoff = mergeValidityCutoff(root.validity_cutoff, child.validity_cutoff);
        break;
      default:
        break;
    }
  }
}

function mergeValidityCutoff(
  a: GovernanceSnapshot['validity_cutoff'],
  b: GovernanceSnapshot['validity_cutoff'],
): GovernanceSnapshot['validity_cutoff'] {
  const byAccount = new Map<string, (typeof a)[0]>();
  for (const row of a) {
    byAccount.set(row.account, row);
  }
  for (const row of b) {
    byAccount.set(row.account, row);
  }
  return [...byAccount.values()];
}

function applyWhitelistToMuted(snapshot: GovernanceSnapshot): void {
  if (snapshot.whitelist.length === 0) {
    return;
  }
  const allow = new Set(snapshot.whitelist);
  snapshot.muted = snapshot.muted.filter((m) => !allow.has(m));
}
