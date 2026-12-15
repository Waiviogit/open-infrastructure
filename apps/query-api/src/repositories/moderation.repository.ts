import { Inject, Injectable } from '@nestjs/common';
import { sql, type Kysely } from 'kysely';
import type { Database } from '../database';
import { KYSELY } from '../database';
import {
  authorNotMutedSql,
  contentVisibleSql,
  isEmptyModerationScope,
  type ModerationScope,
} from './moderation-visibility.sql';
import { textArraySql } from './user-favorites-scope.sql';

export interface ContentKey {
  author: string;
  permlink: string;
}

/** `author/permlink` — the key of a post, comment or thread in moderation results. */
export function contentKeyOf(author: string, permlink: string): string {
  return `${author}/${permlink}`;
}

/**
 * Point checks of the moderation rules for content that is not read through a feed query:
 * a single post, a Hive-proxied discussion or comment list.
 * Errors are not caught: answering "visible" on a failed check would reveal moderated content.
 * @see docs/spec/content-moderation.md
 */
@Injectable()
export class ModerationRepository {
  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  /** True when the content is hidden or its author is muted for this scope. */
  async isBlocked(author: string, permlink: string, scope: ModerationScope): Promise<boolean> {
    if (isEmptyModerationScope(scope)) {
      return false;
    }
    const visible = contentVisibleSql(sql`${author}::text`, sql`${permlink}::text`, scope);
    const result = await sql<{ blocked: boolean }>`SELECT NOT ${visible} AS blocked`.execute(
      this.db,
    );
    return result.rows[0]?.blocked === true;
  }

  /** True when the account is muted for this scope. */
  async isAuthorMuted(author: string, scope: ModerationScope): Promise<boolean> {
    if (isEmptyModerationScope(scope)) {
      return false;
    }
    const visible = authorNotMutedSql(sql`${author}::text`, scope);
    const result = await sql<{ muted: boolean }>`SELECT NOT ${visible} AS muted`.execute(this.db);
    return result.rows[0]?.muted === true;
  }

  /** Keys (`author/permlink`) of the given content that is hidden or by a muted author. */
  async findBlockedKeys(
    keys: readonly ContentKey[],
    scope: ModerationScope,
  ): Promise<Set<string>> {
    if (keys.length === 0 || isEmptyModerationScope(scope)) {
      return new Set();
    }
    const authors = textArraySql(keys.map((k) => k.author));
    const permlinks = textArraySql(keys.map((k) => k.permlink));
    const result = await sql<ContentKey>`
      SELECT k.author, k.permlink
      FROM unnest(${authors}, ${permlinks}) AS k(author, permlink)
      WHERE NOT ${contentVisibleSql(sql`k.author`, sql`k.permlink`, scope)}
    `.execute(this.db);
    return new Set(result.rows.map((row) => contentKeyOf(row.author, row.permlink)));
  }
}
