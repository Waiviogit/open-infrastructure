import { sql, type RawBuilder } from 'kysely';
import { textArraySql } from './user-favorites-scope.sql';

/** Governance moderators of one governance object and the accounts it exempts from their mutes. */
export interface ModerationMuteGroup {
  readonly muters: readonly string[];
  readonly whitelist: readonly string[];
}

/**
 * Whose mutes and hides apply to a read.
 * - `viewer`: signed-in viewer, whose own mutes apply only to that viewer; null for guests.
 * - `muteGroups`: governance moderators, whose mutes apply to everyone.
 * - `hiders`: accounts whose post hides apply: every governance muter plus the viewer.
 * @see docs/spec/content-moderation.md
 */
export interface ModerationScope {
  readonly viewer: string | null;
  readonly muteGroups: readonly ModerationMuteGroup[];
  readonly hiders: readonly string[];
}

/** Nothing is filtered: guest viewer and no governance moderators. */
export const EMPTY_MODERATION_SCOPE: ModerationScope = {
  viewer: null,
  muteGroups: [],
  hiders: [],
};

/** True when the scope filters nothing, so a check can skip the database. */
export function isEmptyModerationScope(scope: ModerationScope): boolean {
  return (
    scope.viewer === null &&
    scope.hiders.length === 0 &&
    scope.muteGroups.every((group) => group.muters.length === 0)
  );
}

function muterMatchesSql(
  authorColumn: RawBuilder<unknown>,
  scope: ModerationScope,
): RawBuilder<boolean>[] {
  const conditions: RawBuilder<boolean>[] = [];
  if (scope.viewer) {
    conditions.push(sql<boolean>`mod_mute.muter = ${scope.viewer}`);
  }
  for (const group of scope.muteGroups) {
    if (group.muters.length === 0) {
      continue;
    }
    const byModerator = sql<boolean>`mod_mute.muter = ANY(${textArraySql(group.muters)})`;
    conditions.push(
      group.whitelist.length === 0
        ? byModerator
        : sql<boolean>`(${byModerator} AND ${authorColumn} <> ALL(${textArraySql(group.whitelist)}))`,
    );
  }
  return conditions;
}

/**
 * The author is not muted by the viewer, nor by a governance moderator unless whitelisted.
 * An anti-join on `user_account_mutes (muted)`: lists are bound as array parameters, so the
 * statement does not grow with the number of muted accounts. `TRUE` when the scope is empty.
 */
export function authorNotMutedSql(
  authorColumn: RawBuilder<unknown>,
  scope: ModerationScope,
): RawBuilder<boolean> {
  const conditions = muterMatchesSql(authorColumn, scope);
  if (conditions.length === 0) {
    return sql<boolean>`TRUE`;
  }
  return sql<boolean>`NOT EXISTS (
    SELECT 1 FROM user_account_mutes AS mod_mute
    WHERE mod_mute.muted = ${authorColumn}
      AND (${sql.join(conditions, sql` OR `)})
  )`;
}

/**
 * The content is not hidden by the viewer or a governance moderator.
 * An anti-join on the `post_hides` primary key prefix `(author, permlink)`.
 * `TRUE` when nobody's hides apply.
 */
export function postNotHiddenSql(
  authorColumn: RawBuilder<unknown>,
  permlinkColumn: RawBuilder<unknown>,
  scope: ModerationScope,
): RawBuilder<boolean> {
  if (scope.hiders.length === 0) {
    return sql<boolean>`TRUE`;
  }
  return sql<boolean>`NOT EXISTS (
    SELECT 1 FROM post_hides AS mod_hide
    WHERE mod_hide.author = ${authorColumn}
      AND mod_hide.permlink = ${permlinkColumn}
      AND mod_hide.hider = ANY(${textArraySql(scope.hiders)})
  )`;
}

/** Both rules for one post, comment or thread: author not muted and content not hidden. */
export function contentVisibleSql(
  authorColumn: RawBuilder<unknown>,
  permlinkColumn: RawBuilder<unknown>,
  scope: ModerationScope,
): RawBuilder<boolean> {
  return sql<boolean>`(${authorNotMutedSql(authorColumn, scope)} AND ${postNotHiddenSql(
    authorColumn,
    permlinkColumn,
    scope,
  )})`;
}
