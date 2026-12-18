import { Injectable } from '@nestjs/common';
import type { ModerationScope } from '../../repositories';
import { GovernanceResolverService, type GovernanceOverlay } from '../governance';
import { buildModerationScope } from './moderation-scope';

/**
 * Resolves the moderation scope of a request from its viewer and governance.
 * Governance moderators come from the cached resolver; mutes and hides themselves are read live
 * by the queries that take the scope.
 * @see docs/spec/content-moderation.md
 */
@Injectable()
export class ModerationScopeResolver {
  constructor(private readonly governanceResolver: GovernanceResolverService) {}

  async resolve(
    viewer: string | undefined | null,
    governanceOverlay?: GovernanceOverlay,
  ): Promise<ModerationScope> {
    const muteGroups = await this.governanceResolver.resolveMuteGroups(
      governanceOverlay,
    );
    return buildModerationScope(viewer, muteGroups);
  }
}
