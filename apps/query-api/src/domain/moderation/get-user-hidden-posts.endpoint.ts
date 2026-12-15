import { Injectable } from '@nestjs/common';

import { PostHidesRepository } from '../../repositories';
import { decodeFeedCursor, encodeFeedCursor } from '../feed/feed-cursor';
import type { ModerationListQuery } from './moderation-list.schema';
import type { HiddenPostsPageDto } from './moderation-list.types';

const EMPTY_PAGE: HiddenPostsPageDto = { items: [], cursor: null, hasMore: false };
const MS_PER_SECOND = 1000;

/**
 * Content an account has hidden, most recently hidden first. The list is the account's own
 * hides only: it is not filtered by moderation, so the account can find and unhide them.
 * @see docs/spec/content-moderation.md
 */
@Injectable()
export class GetUserHiddenPostsEndpoint {
  constructor(private readonly postHides: PostHidesRepository) {}

  async execute(accountName: string, query: ModerationListQuery): Promise<HiddenPostsPageDto> {
    const hider = accountName.trim();
    if (hider.length === 0) {
      return EMPTY_PAGE;
    }
    const cursor = query.cursor ? decodeFeedCursor(query.cursor) : null;
    if (query.cursor && !cursor) {
      return EMPTY_PAGE;
    }

    const rows = await this.postHides.listByHider(
      hider,
      cursor
        ? { hiddenAtUnix: cursor.feedAt, author: cursor.author, permlink: cursor.permlink }
        : null,
      query.limit + 1,
    );
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const last = page[page.length - 1];

    return {
      items: page.map((row) => ({
        author: row.author,
        permlink: row.permlink,
        title: row.title,
        hiddenAt: new Date(row.hidden_at_unix * MS_PER_SECOND).toISOString(),
      })),
      cursor:
        hasMore && last
          ? encodeFeedCursor({
              feedAt: last.hidden_at_unix,
              author: last.author,
              permlink: last.permlink,
            })
          : null,
      hasMore,
    };
  }
}
