import { Injectable } from '@nestjs/common';
import {
  AccountsCurrentRepository,
  ObjectsCoreRepository,
  ThreadsRepository,
} from '../../repositories';
import { decodeFeedCursor } from './feed-cursor';
import type { UserBlogFeedResponse } from './feed-story-dtos';
import type { ObjectThreadsFeedBody } from './schemas/object-threads-feed.schema';
import { hydrateThreadFeedPage } from './thread-feed-hydrator';
import { GovernanceResolverService, type GovernanceOverlay } from '../governance';
import { ModerationScopeResolver } from '../moderation';
import { resolveActivityAuthorsAllowlist } from '../governance/resolve-activity-authors-allowlist';

@Injectable()
export class GetObjectThreadsFeedEndpoint {
  constructor(
    private readonly threadsRepo: ThreadsRepository,
    private readonly objectsCoreRepo: ObjectsCoreRepository,
    private readonly accounts: AccountsCurrentRepository,
    private readonly moderationScope: ModerationScopeResolver,
    private readonly governanceResolver: GovernanceResolverService,
  ) {}

  async execute(
    objectId: string,
    body: ObjectThreadsFeedBody,
    viewerAccount?: string,
    governanceOverlay?: GovernanceOverlay,
  ): Promise<UserBlogFeedResponse | null> {
    const trimmedId = objectId.trim();
    if (!trimmedId) {
      return null;
    }

    const core = await this.objectsCoreRepo.findByObjectIdForPage(trimmedId);
    if (!core) {
      return null;
    }

    const limit = body.limit;
    const limitPlusOne = limit + 1;
    const cursorPayload = body.cursor ? decodeFeedCursor(body.cursor) : null;
    if (body.cursor && !cursorPayload) {
      return {
        items: [],
        cursor: null,
        hasMore: false,
      };
    }

    const moderation = await this.moderationScope.resolve(
      viewerAccount,
      governanceOverlay,
    );

    const includedAuthors = await resolveActivityAuthorsAllowlist(this.governanceResolver, {
      authorsOnly: body.authors_only,
      governanceOverlay,
      authorsGovernanceObjectId: body.authors_governance_object_id,
    });
    if (includedAuthors && includedAuthors.length === 0) {
      return {
        items: [],
        cursor: null,
        hasMore: false,
      };
    }

    const threadRows = await this.threadsRepo.findObjectThreadsFeed(
      trimmedId,
      moderation,
      cursorPayload,
      body.sort,
      limitPlusOne,
      includedAuthors,
    );

    return hydrateThreadFeedPage(
      { threadsRepo: this.threadsRepo, accounts: this.accounts },
      threadRows,
      limit,
      viewerAccount,
    );
  }
}
