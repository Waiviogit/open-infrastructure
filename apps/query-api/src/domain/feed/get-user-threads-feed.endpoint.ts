import { Injectable } from '@nestjs/common';
import {
  AccountsCurrentRepository,
  ThreadsRepository,
} from '../../repositories';
import { ModerationScopeResolver } from '../moderation';
import { decodeFeedCursor } from './feed-cursor';
import type { UserBlogFeedResponse } from './feed-story-dtos';
import type { UserThreadsFeedBody } from './schemas/user-threads-feed.schema';
import { hydrateThreadFeedPage } from './thread-feed-hydrator';
import type { GovernanceOverlay } from '../governance';

@Injectable()
export class GetUserThreadsFeedEndpoint {
  constructor(
    private readonly threadsRepo: ThreadsRepository,
    private readonly accounts: AccountsCurrentRepository,
    private readonly moderationScope: ModerationScopeResolver,
  ) {}

  async execute(
    profileAccountName: string,
    body: UserThreadsFeedBody,
    viewerAccount?: string,
    governanceOverlay?: GovernanceOverlay,
  ): Promise<UserBlogFeedResponse | null> {
    const accountRow = await this.accounts.findByName(profileAccountName);
    if (!accountRow) {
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

    const threadRows = await this.threadsRepo.findUserThreadsFeed(
      profileAccountName,
      moderation,
      cursorPayload,
      body.sort,
      limitPlusOne,
    );

    return hydrateThreadFeedPage(
      { threadsRepo: this.threadsRepo, accounts: this.accounts },
      threadRows,
      limit,
      viewerAccount,
    );
  }
}
