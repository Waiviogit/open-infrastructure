import { sql, type Kysely } from 'kysely';
import type { OdlDatabase } from '@opden-data-layer/odl-db-types';

import { E2E_GOVERNANCE_MODERATOR, E2E_GOVERNANCE_OBJECT_ID } from '../e2e-env';

/**
 * Moderation fixtures for the query-api e2e suite. Rows are committed: the server runs in another
 * process. Hides and mutes are read on every request; the list of moderators is cached by the
 * server, so the platform governance object is seeded before the server starts.
 */
const GOVERNANCE_CREATOR = 'e2e-governance-owner';

/** Platform governance object with one moderator. Safe to run again on a prepared database. */
export async function seedPlatformGovernance(db: Kysely<OdlDatabase>): Promise<void> {
  await db
    .insertInto('objects_core')
    .values({
      object_id: E2E_GOVERNANCE_OBJECT_ID,
      object_type: 'governance',
      creator: GOVERNANCE_CREATOR,
      transaction_id: `tx-${E2E_GOVERNANCE_OBJECT_ID}`,
    })
    .onConflict((oc) => oc.column('object_id').doNothing())
    .execute();
  await db
    .insertInto('object_updates')
    .values({
      update_id: `${E2E_GOVERNANCE_OBJECT_ID}-moderator`,
      object_id: E2E_GOVERNANCE_OBJECT_ID,
      update_type: 'moderators',
      creator: GOVERNANCE_CREATOR,
      locale: null,
      created_at_unix: 1,
      event_seq: BigInt(1),
      transaction_id: `tx-${E2E_GOVERNANCE_OBJECT_ID}-moderator`,
      value_text: E2E_GOVERNANCE_MODERATOR,
      value_geo: null,
      value_json: null,
    })
    .onConflict((oc) => oc.column('update_id').doNothing())
    .execute();
}

/** Removes the seeded platform governance object, so it does not leak into other suites. */
export async function removePlatformGovernance(db: Kysely<OdlDatabase>): Promise<void> {
  await db.deleteFrom('object_updates').where('object_id', '=', E2E_GOVERNANCE_OBJECT_ID).execute();
  await db.deleteFrom('objects_core').where('object_id', '=', E2E_GOVERNANCE_OBJECT_ID).execute();
}

/** Removes the given accounts with their posts, hides and mutes. */
export async function resetModeration(
  db: Kysely<OdlDatabase>,
  accounts: readonly string[],
): Promise<void> {
  const names = [...accounts];
  await db.deleteFrom('post_hides').where((eb) =>
    eb.or([eb('author', 'in', names), eb('hider', 'in', names)]),
  ).execute();
  await db.deleteFrom('user_account_mutes').where((eb) =>
    eb.or([eb('muter', 'in', names), eb('muted', 'in', names)]),
  ).execute();
  await db.deleteFrom('posts').where('author', 'in', names).execute();
  await db.deleteFrom('accounts_current').where('name', 'in', names).execute();
}

export async function insertAccount(db: Kysely<OdlDatabase>, name: string): Promise<void> {
  await db
    .insertInto('accounts_current')
    .values({
      name,
      comment_count: 0,
      lifetime_vote_count: 0,
      post_count: 0,
      object_reputation: 0,
      wobjects_weight: 0,
      last_posts_count: 0,
      users_following_count: 0,
      followers_count: 0,
      stage_version: 0,
    })
    .onConflict((oc) => oc.column('name').doNothing())
    .execute();
}

/** Root post created `ageSec` seconds ago. */
export async function insertRootPost(
  db: Kysely<OdlDatabase>,
  input: { author: string; permlink: string; ageSec: number },
): Promise<void> {
  const createdUnix = Math.floor(Date.now() / 1000) - input.ageSec;
  await sql`
    INSERT INTO posts (author, permlink, created_unix, depth, net_rshares, children)
    VALUES (${input.author}, ${input.permlink}, ${createdUnix}, 0, 0, 0)
  `.execute(db);
}

export async function hidePost(
  db: Kysely<OdlDatabase>,
  input: { hider: string; author: string; permlink: string },
): Promise<void> {
  await db
    .insertInto('post_hides')
    .values({
      hider: input.hider,
      author: input.author,
      permlink: input.permlink,
      hidden_at_unix: Math.floor(Date.now() / 1000),
      event_seq: BigInt(1),
    })
    .execute();
}

export async function muteAccount(
  db: Kysely<OdlDatabase>,
  input: { muter: string; muted: string },
): Promise<void> {
  await db.insertInto('user_account_mutes').values(input).execute();
}
