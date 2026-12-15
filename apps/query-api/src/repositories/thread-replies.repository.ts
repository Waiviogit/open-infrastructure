import { Injectable, Inject, Logger } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { sql } from 'kysely';

import type { Database } from '../database';
import { KYSELY } from '../database';
import { contentVisibleSql, type ModerationScope } from './moderation-visibility.sql';

@Injectable()
export class ThreadRepliesRepository {
  private readonly logger = new Logger(ThreadRepliesRepository.name);

  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  async countUnreadOnUserThreads(
    profileName: string,
    cursorUnix: number | null,
    moderation: ModerationScope,
  ): Promise<number> {
    const trimmed = profileName.trim();
    if (trimmed.length === 0) {
      return 0;
    }

    try {
      let query = this.db
        .selectFrom('thread_replies')
        .innerJoin('threads', (join) =>
          join
            .onRef('threads.author', '=', 'thread_replies.parent_author')
            .onRef('threads.permlink', '=', 'thread_replies.parent_permlink'),
        )
        .select((eb) => eb.fn.countAll<number>().as('count'))
        .where('threads.deleted', '=', false)
        .where((eb) =>
          eb.or([
            eb.and([
              sql<boolean>`LOWER(threads.author) = LOWER(${trimmed})`,
              eb('threads.bulk_message', '=', false),
            ]),
            sql<boolean>`EXISTS (SELECT 1 FROM unnest(threads.mentions) AS m WHERE LOWER(m) = LOWER(${trimmed}))`,
          ]),
        )
        .where(sql<boolean>`LOWER(thread_replies.author) <> LOWER(${trimmed})`)
        .where(
          contentVisibleSql(sql`thread_replies.author`, sql`thread_replies.permlink`, moderation),
        );

      if (cursorUnix !== null) {
        query = query.where('thread_replies.created_unix', '>', cursorUnix);
      }

      const row = await query.executeTakeFirst();
      return Number(row?.count ?? 0);
    } catch (error) {
      this.logger.error(
        `countUnreadOnUserThreads failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 0;
    }
  }
}
