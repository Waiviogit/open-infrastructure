import type { ModerationMuteGroup, ModerationScope } from '../../repositories';

/**
 * Whose mutes and hides apply to one read: the viewer's own (personal) and those of governance
 * moderators (app-wide). A governance object without moderators contributes nothing.
 * @see docs/spec/content-moderation.md
 */
export function buildModerationScope(
  viewer: string | undefined | null,
  muteGroups: readonly ModerationMuteGroup[],
): ModerationScope {
  const viewerAccount = viewer?.trim() ?? '';
  const groups = muteGroups.filter((group) => group.muters.length > 0);
  const hiders = new Set<string>(groups.flatMap((group) => group.muters));
  if (viewerAccount.length > 0) {
    hiders.add(viewerAccount);
  }
  return {
    viewer: viewerAccount.length > 0 ? viewerAccount : null,
    muteGroups: groups,
    hiders: [...hiders],
  };
}
