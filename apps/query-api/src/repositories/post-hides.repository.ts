import { Inject, Injectable, Logger } from '@nestjs/common';
import { sql, type Kysely } from 'kysely';

import type { Database } from '../database';
import { KYSELY } from '../database';

export interface HiddenPostRow {
  author: string;
  permlink: string;
  hidden_at_unix: number;
  /** Title of the indexed post; null for comments, threads and content not in `posts`. */
  title: string | null;
}

export interface HiddenPostsCursor {
  hiddenAtUnix: number;
  author: string;
  permlink: string;
}

/**
 * Read side of `post_hides`: the content one account has hidden.
 * @see docs/spec/content-moderation.md
 */
@Injectable()
export class PostHidesRepository {
  private readonly logger = new Logger(PostHidesRepository.name);

  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  /** Content hidden by `hider`, most recently hidden first (keyset on `idx_post_hides_hider`). */
  async listByHider(
    hider: string,
    cursor: HiddenPostsCursor | null,
    limitPlusOne: number,
  ): Promise<HiddenPostRow[]> {
    const before = cursor
      ? sql`AND (h.hidden_at_unix, h.author, h.permlink) < (${cursor.hiddenAtUnix}, ${cursor.author}, ${cursor.permlink})`
      : sql``;
    try {
      const result = await sql<{
        author: string;
        permlink: string;
        hidden_at_unix: number | string;
        title: string | null;
      }>`
        SELECT h.author, h.permlink, h.hidden_at_unix, p.title
        FROM post_hides AS h
        LEFT JOIN posts AS p
          ON p.author = h.author AND p.permlink = h.permlink
        WHERE h.hider = ${hider}
          ${before}
        ORDER BY h.hidden_at_unix DESC, h.author DESC, h.permlink DESC
        LIMIT ${limitPlusOne}
      `.execute(this.db);
      return result.rows.map((row) => ({
        author: row.author,
        permlink: row.permlink,
        hidden_at_unix: Number(row.hidden_at_unix),
        title: row.title,
      }));
    } catch (error) {
      this.logger.error((error as Error).message);
      return [];
    }
  }
}
