import { Injectable, Inject, Logger } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { sql } from 'kysely';
import { Thread } from '@opden-data-layer/odl-db-types';

import type { Database } from '../database';
import { KYSELY } from '../database';
import { contentVisibleSql, type ModerationScope } from './moderation-visibility.sql';

export interface ThreadVoteSummary {
  totalCount: number;
  previewVoters: string[];
  voted: boolean;
}

export interface ThreadVoterCounts {
  upvoteCount: number;
  downvoteCount: number;
  totalHiveRsharesSum: number;
  totalWaivRsharesSum: number;
}

export interface ThreadVoterDbRow {
  voter: string;
  percent: number | null;
  weight: number | null;
  rshares: bigint | null;
  rshares_waiv: number | null;
}

export type ThreadVoteDirection = 'up' | 'down';

const PREVIEW_VOTER_LIMIT = 3;

const THREAD_VISIBLE = (moderation: ModerationScope) =>
  contentVisibleSql(sql`threads.author`, sql`threads.permlink`, moderation);

@Injectable()
export class ThreadsRepository {
  private readonly logger = new Logger(ThreadsRepository.name);

  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  /**
   * Profile threads (`byUser`): mentions profile or author's own non-bulk threads.
   */
  async findUserThreadsFeed(
    profileName: string,
    moderation: ModerationScope,
    cursor: { feedAt: number; author: string; permlink: string } | null,
    sort: 'latest' | 'oldest',
    limitPlusOne: number,
  ): Promise<Thread[]> {
    let qb = this.db
      .selectFrom('threads')
      .selectAll()
      .where('deleted', '=', false)
      .where((eb) =>
        eb.or([
          eb.and([
            sql<boolean>`LOWER(threads.author) = LOWER(${profileName})`,
            eb('bulk_message', '=', false),
          ]),
          sql<boolean>`EXISTS (SELECT 1 FROM unnest(threads.mentions) AS m WHERE LOWER(m) = LOWER(${profileName}))`,
        ]),
      )
      .where(THREAD_VISIBLE(moderation));

    if (cursor) {
      if (sort === 'latest') {
        qb = qb.where(
          sql`(threads.created_unix, threads.author, threads.permlink) < (${cursor.feedAt}, ${cursor.author}, ${cursor.permlink})` as never,
        );
      } else {
        qb = qb.where(
          sql`(threads.created_unix, threads.author, threads.permlink) > (${cursor.feedAt}, ${cursor.author}, ${cursor.permlink})` as never,
        );
      }
    }

    if (sort === 'latest') {
      qb = qb
        .orderBy('threads.created_unix', 'desc')
        .orderBy('threads.author', 'desc')
        .orderBy('threads.permlink', 'desc');
    } else {
      qb = qb
        .orderBy('threads.created_unix', 'asc')
        .orderBy('threads.author', 'asc')
        .orderBy('threads.permlink', 'asc');
    }

    return qb.limit(limitPlusOne).execute();
  }

  /**
   * Object/hashtag threads (`byHashtag`): threads whose `hashtags` array contains `objectId`.
   */
  async findObjectThreadsFeed(
    objectId: string,
    moderation: ModerationScope,
    cursor: { feedAt: number; author: string; permlink: string } | null,
    sort: 'latest' | 'oldest',
    limitPlusOne: number,
    includedAuthors?: readonly string[],
  ): Promise<Thread[]> {
    let qb = this.db
      .selectFrom('threads')
      .selectAll()
      .where('deleted', '=', false)
      .where(sql<boolean>`${objectId} = ANY(threads.hashtags)` as never)
      .where(THREAD_VISIBLE(moderation));

    if (includedAuthors && includedAuthors.length > 0) {
      qb = qb.where('author', 'in', includedAuthors as string[]);
    }

    if (cursor) {
      if (sort === 'latest') {
        qb = qb.where(
          sql`(threads.created_unix, threads.author, threads.permlink) < (${cursor.feedAt}, ${cursor.author}, ${cursor.permlink})` as never,
        );
      } else {
        qb = qb.where(
          sql`(threads.created_unix, threads.author, threads.permlink) > (${cursor.feedAt}, ${cursor.author}, ${cursor.permlink})` as never,
        );
      }
    }

    if (sort === 'latest') {
      qb = qb
        .orderBy('threads.created_unix', 'desc')
        .orderBy('threads.author', 'desc')
        .orderBy('threads.permlink', 'desc');
    } else {
      qb = qb
        .orderBy('threads.created_unix', 'asc')
        .orderBy('threads.author', 'asc')
        .orderBy('threads.permlink', 'asc');
    }

    return qb.limit(limitPlusOne).execute();
  }

  /**
   * Hub "Threads" tab: threads whose `hashtags` overlap the active objects `account` follows,
   * newest first by `(created_unix, author, permlink)`.
   */
  async findFollowedObjectsThreadsFeed(
    account: string,
    moderation: ModerationScope,
    cursor: { feedAt: number; author: string; permlink: string } | null,
    limitPlusOne: number,
  ): Promise<Thread[]> {
    let qb = this.db
      .selectFrom('threads')
      .selectAll()
      .where('deleted', '=', false)
      .where(
        sql<boolean>`threads.hashtags && ARRAY(
          SELECT uof.object_id
          FROM user_object_follows AS uof
          INNER JOIN objects_core AS oc
            ON oc.object_id = uof.object_id
           AND oc.status = 'active'
          WHERE uof.account = ${account}
        )` as never,
      )
      .where(THREAD_VISIBLE(moderation));

    if (cursor) {
      qb = qb.where(
        sql`(threads.created_unix, threads.author, threads.permlink) < (${cursor.feedAt}, ${cursor.author}, ${cursor.permlink})` as never,
      );
    }

    try {
      return await qb
        .orderBy('threads.created_unix', 'desc')
        .orderBy('threads.author', 'desc')
        .orderBy('threads.permlink', 'desc')
        .limit(limitPlusOne)
        .execute();
    } catch (e) {
      this.logger.error((e as Error).message);
      return [];
    }
  }

  /**
   * Vote counts and preview voters from `thread_active_votes` (same shape as post feed).
   */
  async findThreadActiveVoteSummaries(
    keys: { author: string; permlink: string }[],
    viewerAccount?: string,
  ): Promise<Map<string, ThreadVoteSummary>> {
    const result = new Map<string, ThreadVoteSummary>();
    if (keys.length === 0) {
      return result;
    }

    const pairKey = (a: string, p: string) => `${a}\0${p}`;

    for (const k of keys) {
      result.set(pairKey(k.author, k.permlink), {
        totalCount: 0,
        previewVoters: [],
        voted: false,
      });
    }

    const whereSql = sql.join(
      keys.map((k) => sql`(author = ${k.author} AND permlink = ${k.permlink})`),
      sql` OR `,
    );

    const viewerTrimmed = viewerAccount?.trim() ?? '';
    const viewerVotedExpr =
      viewerTrimmed.length > 0
        ? sql`BOOL_OR(LOWER(TRIM(voter)) = LOWER(${viewerTrimmed})) OVER (PARTITION BY author, permlink)`
        : sql`false`;

    const rows = await sql<{
      author: string;
      permlink: string;
      voter: string;
      cnt: string | number;
      viewer_voted: boolean;
    }>`
      SELECT author, permlink, voter, cnt, viewer_voted
      FROM (
        SELECT
          author,
          permlink,
          voter,
          COUNT(*) OVER (PARTITION BY author, permlink) AS cnt,
          ROW_NUMBER() OVER (
            PARTITION BY author, permlink
            ORDER BY COALESCE(rshares, 0) DESC NULLS LAST, voter ASC
          ) AS rn,
          ${viewerVotedExpr} AS viewer_voted
        FROM thread_active_votes
        WHERE ${whereSql}
      ) t
      WHERE rn <= ${PREVIEW_VOTER_LIMIT}
    `.execute(this.db);

    for (const row of rows.rows) {
      const pk = pairKey(row.author, row.permlink);
      const existing = result.get(pk);
      if (existing) {
        existing.totalCount = Number(row.cnt);
        existing.voted = Boolean(row.viewer_voted);
        existing.previewVoters.push(row.voter);
      }
    }

    return result;
  }

  async findThreadByKey(
    author: string,
    permlink: string,
  ): Promise<Thread | undefined> {
    return this.db
      .selectFrom('threads')
      .selectAll()
      .where('author', '=', author)
      .where('permlink', '=', permlink)
      .executeTakeFirst();
  }

  async findThreadVoterCounts(author: string, permlink: string): Promise<ThreadVoterCounts> {
    const row = await sql<{
      up_cnt: string | number;
      down_cnt: string | number;
      total_rshares: string | number;
      total_rshares_waiv: string | number;
    }>`
      SELECT
        COUNT(*) FILTER (
          WHERE COALESCE(percent, 0) > 0 OR COALESCE(rshares, 0) > 0
        ) AS up_cnt,
        COUNT(*) FILTER (WHERE COALESCE(percent, 0) < 0) AS down_cnt,
        COALESCE(SUM(COALESCE(rshares, 0)), 0) AS total_rshares,
        COALESCE(SUM(COALESCE(rshares_waiv, 0)), 0) AS total_rshares_waiv
      FROM thread_active_votes
      WHERE author = ${author} AND permlink = ${permlink}
    `.execute(this.db);

    const data = row.rows[0];
    return {
      upvoteCount: Number(data?.up_cnt ?? 0),
      downvoteCount: Number(data?.down_cnt ?? 0),
      totalHiveRsharesSum: Number(data?.total_rshares ?? 0),
      totalWaivRsharesSum: Number(data?.total_rshares_waiv ?? 0),
    };
  }

  async findThreadVotersByDirection(
    author: string,
    permlink: string,
    direction: ThreadVoteDirection,
  ): Promise<ThreadVoterDbRow[]> {
    const directionFilter =
      direction === 'up'
        ? sql`(COALESCE(percent, 0) > 0 OR COALESCE(rshares, 0) > 0)`
        : sql`COALESCE(percent, 0) < 0`;

    const rows = await sql<{
      voter: string;
      percent: number | null;
      weight: number | null;
      rshares: bigint | null;
      rshares_waiv: number | null;
    }>`
      SELECT voter, percent, weight, rshares, rshares_waiv
      FROM thread_active_votes
      WHERE author = ${author}
        AND permlink = ${permlink}
        AND ${directionFilter}
    `.execute(this.db);

    return rows.rows;
  }
}
