import type { Kysely } from 'kysely';
import { sql } from 'kysely';

/**
 * Hive account name grammar (`isHiveAccountName` in `@opden-data-layer/common`): 3–16 chars,
 * dot-separated segments of 3+ chars, each starts with a letter, ends with a letter or digit.
 */
const HIVE_ACCOUNT_NAME_SQL_RE =
  '^[a-z][a-z0-9-]+[a-z0-9](\\.[a-z][a-z0-9-]+[a-z0-9])*$';
const HIVE_ACCOUNT_NAME_MIN_LENGTH = 3;
const HIVE_ACCOUNT_NAME_MAX_LENGTH = 16;

/**
 * `post_mentions` held raw `@name` captures: trailing punctuation (`brujita18.`), mixed case and
 * strings no Hive account can have. The indexer now stores lowercase valid names only
 * (`extractMentions`); this rewrites existing rows the same way. Rows that do not normalize to a
 * valid name are removed; the normalized row is skipped when the post already has it.
 * Irreversible data fix: `down` keeps the normalized rows.
 * @see docs/spec/data-model/posts.md
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    WITH removed AS (
      DELETE FROM post_mentions
      WHERE NOT (
        account ~ ${HIVE_ACCOUNT_NAME_SQL_RE}
        AND length(account) BETWEEN ${HIVE_ACCOUNT_NAME_MIN_LENGTH} AND ${HIVE_ACCOUNT_NAME_MAX_LENGTH}
      )
      RETURNING author, permlink, rtrim(lower(account), '.-') AS account
    )
    INSERT INTO post_mentions (author, permlink, account)
    SELECT DISTINCT author, permlink, account
    FROM removed
    WHERE account ~ ${HIVE_ACCOUNT_NAME_SQL_RE}
      AND length(account) BETWEEN ${HIVE_ACCOUNT_NAME_MIN_LENGTH} AND ${HIVE_ACCOUNT_NAME_MAX_LENGTH}
    ON CONFLICT (author, permlink, account) DO NOTHING
  `.execute(db);
}

export async function down(): Promise<void> {
  // Data fix only: the removed raw captures cannot be restored.
}
