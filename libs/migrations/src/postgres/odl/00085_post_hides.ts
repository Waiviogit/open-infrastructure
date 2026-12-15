import type { Kysely } from 'kysely';
import { sql } from 'kysely';

/**
 * Hidden Hive content keyed by `(author, permlink)`: posts, comments and threads share the key.
 * One row per hider, so one moderator's unhide does not reveal a post another moderator hid.
 * No FK to `posts`: a hide also applies to content that is not indexed (comments, Hive fallback).
 * The primary key prefix `(author, permlink)` serves the read-side anti-join; the hider index
 * serves the "my hidden posts" list.
 * @see docs/spec/content-moderation.md
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE post_hides (
      hider          TEXT NOT NULL,
      author         TEXT NOT NULL,
      permlink       TEXT NOT NULL,
      hidden_at_unix BIGINT NOT NULL,
      event_seq      BIGINT NOT NULL,
      PRIMARY KEY (author, permlink, hider)
    )
  `.execute(db);

  await sql`
    CREATE INDEX idx_post_hides_hider
    ON post_hides (hider, hidden_at_unix DESC, author, permlink)
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP INDEX IF EXISTS idx_post_hides_hider`.execute(db);
  await sql`DROP TABLE IF EXISTS post_hides`.execute(db);
}
