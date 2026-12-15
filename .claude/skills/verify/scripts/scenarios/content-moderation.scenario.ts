/**
 * Hide post + mute account (docs/spec/content-moderation.md).
 * seed:   governance object `vmod-governance` with moderator `vmod-mod`, accounts, root posts of
 *         `vmod-alice` (3) and `vmod-spam` (2) — post rows are seed data.
 * drive:  `post_hide` by the moderator on vmod-alice/post-1 and a personal hide by `vmod-bob` on
 *         post-2, a moderator mute of `vmod-spam`, built with the web's hive-broadcast builders.
 * probe:  `post_hides` / `user_account_mutes` rows.
 * undo:   moderator unhide + unmute (what the settings tabs broadcast).
 * reset:  removes hides and mutes of the scenario accounts (before a web run).
 * Run query-api with GOVERNANCE_OBJECT_ID=vmod-governance. The web run (`content-moderation.web.cjs`)
 * replays its own broadcasts through `replay-ops.scenario.ts`.
 */
import {
  buildHiveMuteOp,
  buildHiveUnfollowOp,
  buildOslPostHideOp,
} from '@opden-data-layer/hive-broadcast';
import { sql } from 'kysely';
import type { Scenario } from '../indexer-harness';

const OSL_ID = process.env.ODL_NETWORK === 'testnet' ? 'osl-testnet' : 'osl-mainnet';
const GOVERNANCE_ID = 'vmod-governance';
const OWNER = 'vmod-owner';
const MOD = 'vmod-mod';
const BOB = 'vmod-bob';
const ALICE = 'vmod-alice';
const SPAM = 'vmod-spam';
const ACCOUNTS = [OWNER, MOD, BOB, ALICE, SPAM];
const POSTS: [author: string, count: number][] = [
  [ALICE, 3],
  [SPAM, 2],
];
const SECONDS_PER_HOUR = 3600;

const hide = (account: string, permlink: string, action: 'hide' | 'unhide') =>
  buildOslPostHideOp({ id: OSL_ID, account, author: ALICE, permlink, action });

const scenario: Scenario = {
  async seed(h) {
    for (const name of ACCOUNTS) {
      await sql`INSERT INTO accounts_current (name) VALUES (${name}) ON CONFLICT (name) DO NOTHING`.execute(h.db);
    }
    await sql`
      INSERT INTO objects_core (object_id, object_type, creator, transaction_id)
      VALUES (${GOVERNANCE_ID}, 'governance', ${OWNER}, 'tx-vmod-governance')
      ON CONFLICT (object_id) DO NOTHING
    `.execute(h.db);
    await sql`
      INSERT INTO object_updates
        (update_id, object_id, update_type, creator, created_at_unix, event_seq, transaction_id, value_text)
      VALUES ('vmod-governance-moderator', ${GOVERNANCE_ID}, 'moderators', ${OWNER}, 1, 1, 'tx-vmod-moderator', ${MOD})
      ON CONFLICT (update_id) DO NOTHING
    `.execute(h.db);

    const nowUnix = Math.floor(Date.now() / 1000);
    for (const [author, count] of POSTS) {
      for (let n = 1; n <= count; n++) {
        const permlink = `post-${n}`;
        const createdUnix = nowUnix - n * SECONDS_PER_HOUR;
        await h.db
          .insertInto('posts')
          .values({
            author,
            permlink,
            title: `${author} post ${n}`,
            body: `Body of post ${n} by ${author}.`,
            depth: 0,
            created: new Date(createdUnix * 1000).toISOString(),
            created_unix: createdUnix,
            root_author: author,
            root_permlink: permlink,
          } as never)
          .onConflict((oc) => oc.doNothing())
          .execute();
      }
    }
    h.log('posts', await h.db.selectFrom('posts').select(['author', 'permlink']).where('author', 'in', [ALICE, SPAM]).execute());
  },

  async drive(h) {
    await h.hiveBlock([hide(MOD, 'post-1', 'hide')]);
    await h.hiveBlock([hide(MOD, 'post-1', 'hide')]);
    await h.hiveBlock([hide(BOB, 'post-2', 'hide')]);
    await h.hiveBlock([buildHiveMuteOp(MOD, SPAM)]);
  },

  async probe(h) {
    h.log(
      'post_hides',
      await h.db.selectFrom('post_hides').select(['hider', 'author', 'permlink']).where('author', '=', ALICE).orderBy('hider').execute(),
    );
    h.log(
      'user_account_mutes',
      await h.db.selectFrom('user_account_mutes').selectAll().where('muted', '=', SPAM).execute(),
    );
  },

  async undo(h) {
    await h.hiveBlock([hide(MOD, 'post-1', 'unhide')]);
    await h.hiveBlock([buildHiveUnfollowOp(MOD, SPAM)]);
  },

  async reset(h) {
    await h.db.deleteFrom('post_hides').where('author', 'in', [ALICE, SPAM]).execute();
    await h.db.deleteFrom('user_account_mutes').where('muted', 'in', [ALICE, SPAM]).execute();
  },
};

export default scenario;
