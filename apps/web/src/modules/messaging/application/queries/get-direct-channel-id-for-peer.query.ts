import 'server-only';

import { buildDmAlias, buildDmChannelId } from '@opden-data-layer/core/utils/osl-messaging';
import { computeDmPairHash } from '@opden-data-layer/core/utils/osl-messaging-crypto';

import { fetchChannelByAlias, fetchChannelById } from '../../infrastructure/messaging.client';

/**
 * Existing direct channel between `viewer` and `peer`, resolved the way the indexer stores it:
 * by the `dm:<pairHash>` alias, then by the `dm-<pairHash>` id (channels created before aliases).
 * Null when the two have no channel yet (a `?peer=` draft before its first message).
 */
export async function getDirectChannelIdForPeerQuery(
  viewer: string,
  peer: string,
): Promise<string | null> {
  const self = viewer.trim().toLowerCase();
  const other = peer.trim().toLowerCase();
  if (!self || !other || self === other) {
    return null;
  }
  const pairHash = computeDmPairHash([self, other]);
  const byAlias = await fetchChannelByAlias(buildDmAlias(pairHash), viewer);
  if (byAlias?.channel_id) {
    return byAlias.channel_id;
  }
  const byId = await fetchChannelById(buildDmChannelId(pairHash), viewer);
  return byId?.channel_id ?? null;
}
