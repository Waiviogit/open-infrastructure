import { Injectable } from '@nestjs/common';
import type { AggregatedObject } from '@opden-data-layer/objects-domain';
import { ObjectViewService } from '@opden-data-layer/objects-domain';
import {
  AccountsCurrentRepository,
  AggregatedObjectRepository,
  UserObjectFollowsRepository,
} from '../../repositories';
import { ObjectProjectionService } from '../object-projection';
import { FOLLOWING_OBJECTS_CARD_UPDATE_TYPES } from './social.constants';
import type { UserFollowingObjectsQuery } from './user-social-list.schema';
import type { FollowingObjectItem, PaginatedFollowingObjects } from './paginated-objects.types';
import type { GovernanceOverlay } from '../governance';

function orderAggregatedByIds(objects: AggregatedObject[], objectIds: string[]): AggregatedObject[] {
  const map = new Map(objects.map((o) => [o.core.object_id, o]));
  return objectIds.map((id) => map.get(id)).filter((o): o is AggregatedObject => o != null);
}

@Injectable()
export class GetUserFollowingObjectsEndpoint {
  constructor(
    private readonly accounts: AccountsCurrentRepository,
    private readonly objectFollows: UserObjectFollowsRepository,
    private readonly aggregatedObjectRepo: AggregatedObjectRepository,
    private readonly objectViewService: ObjectViewService,
    private readonly objectProjection: ObjectProjectionService,
  ) {}

  async execute(
    username: string,
    query: UserFollowingObjectsQuery,
    locale: string,
    governanceOverlay: GovernanceOverlay | undefined,
    viewerAccount: string | undefined,
  ): Promise<PaginatedFollowingObjects | null> {
    const name = username.trim();
    if (name.length === 0) {
      return null;
    }

    const row = await this.accounts.findByName(name);
    if (!row) {
      return null;
    }

    const sortMode = query.sort === 'recency' ? 'recency' : 'weight';

    const [total, followRows] = await Promise.all([
      this.objectFollows.countByAccount(name),
      this.objectFollows.findObjectsByAccount(name, sortMode, query.skip, query.limit),
    ]);

    const objectIds = followRows.map((r) => r.object_id);
    const weightById = new Map(followRows.map((r) => [r.object_id, r.weight]));

    if (objectIds.length === 0) {
      return { items: [], total, hasMore: false };
    }

    const { objects, voterWaivPowers, rankVoteProjection } =
      await this.aggregatedObjectRepo.loadByObjectIds(objectIds, {
        viewerAccount,
      });
    const ordered = orderAggregatedByIds(objects, objectIds);

    const views = this.objectViewService.resolve(ordered, voterWaivPowers, {
      update_types: [...FOLLOWING_OBJECTS_CARD_UPDATE_TYPES],
      locale,
      include_rejected: false,
    });

    const projectedList = await this.objectProjection.batchProject(views, {
      locale,
      includeSeo: false,
      governanceOverlay,
      viewerAccount,
      rankVoteProjection,
    });

    const followedByViewer = await this.resolveViewerFollowedIds(name, viewerAccount, objectIds);

    const items: FollowingObjectItem[] = projectedList.map((p) => ({
      ...p,
      weight: weightById.get(p.object_id) ?? p.weight,
      isCurrentFollowing: followedByViewer.has(p.object_id),
    }));

    return {
      items,
      total,
      hasMore: query.skip + items.length < total,
    };
  }

  /** Object ids on this page that the viewer follows; the profile owner follows every row by definition. */
  private async resolveViewerFollowedIds(
    profileName: string,
    viewerAccount: string | undefined,
    objectIds: string[],
  ): Promise<Set<string>> {
    const viewer = viewerAccount?.trim();
    if (!viewer) {
      return new Set();
    }
    if (viewer.toLowerCase() === profileName.toLowerCase()) {
      return new Set(objectIds);
    }
    return new Set(await this.objectFollows.findFollowedActiveObjectIdsAmong(viewer, objectIds));
  }
}
