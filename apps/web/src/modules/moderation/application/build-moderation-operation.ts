import {
  buildHiveMuteOp,
  buildHiveUnfollowOp,
  buildOslPostHideOp,
} from '@opden-data-layer/hive-broadcast';

import type { ModerationAction } from '../domain/moderation-action';

/**
 * The single `custom_json` of a moderation action: an OSL `post_hide` event for hide / unhide, a
 * Hive `follow` op for mute (`ignore`) / unmute (empty `what`, the same op as unfollow).
 */
export function buildModerationOperation(
  action: ModerationAction,
  actor: string,
  oslCustomJsonId: string,
) {
  switch (action.kind) {
    case 'hide':
    case 'unhide':
      return buildOslPostHideOp({
        id: oslCustomJsonId,
        account: actor,
        author: action.author,
        permlink: action.permlink,
        action: action.kind,
      });
    case 'mute':
      return buildHiveMuteOp(actor, action.account);
    case 'unmute':
      return buildHiveUnfollowOp(actor, action.account);
  }
}
