import type { UserAccountMutesRepository } from '../../repositories';

/**
 * Viewer's own mutes for the Updates tab; guests exclude nobody. Posts and threads use the
 * moderation scope instead (`ModerationScopeResolver`); Activity adds governance mutes on top.
 */
export async function resolveHubFeedExcludedAuthors(
  userAccountMutesRepo: UserAccountMutesRepository,
  viewer: string,
): Promise<string[]> {
  return viewer.length > 0 ? userAccountMutesRepo.listMutedForMuters([viewer]) : [];
}
