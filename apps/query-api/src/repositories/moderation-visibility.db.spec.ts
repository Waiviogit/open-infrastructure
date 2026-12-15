import { sql, type Kysely } from 'kysely';
import { migrateToLatest } from '@opden-data-layer/migrations';
import type { OdlDatabase } from '@opden-data-layer/odl-db-types';
import {
  createTestDb,
  resolveTestPostgresUrl,
  withRollback,
} from '@opden-data-layer/test-postgres';

import type { Database } from '../database';
import { HubPostsFeedRepository } from './hub-posts-feed.repository';
import { HubThreadsFeedRepository } from './hub-threads-feed.repository';
import { EMPTY_MODERATION_SCOPE, type ModerationScope } from './moderation-visibility.sql';
import { ModerationRepository } from './moderation.repository';
import type { ObjectPostFeedScope } from './object-post-feed-scope.types';
import { PostHidesRepository } from './post-hides.repository';
import { PostRepliesRepository } from './post-replies.repository';
import { PostsRepository } from './posts.repository';
import { ThreadRepliesRepository } from './thread-replies.repository';
import { ThreadsRepository } from './threads.repository';
import { UserAccountMutesRepository } from './user-account-mutes.repository';

const describeDb = process.env.POSTGRES_TEST_URL ? describe : describe.skip;

type Trx = Kysely<OdlDatabase>;

const LIMIT = 50;
const OBJECT_ID = 'mod-obj';

function asDb(trx: Trx): Kysely<Database> {
  return trx as unknown as Kysely<Database>;
}

/** Scope of one governance object (`muters`, `whitelist`) plus an optional signed-in viewer. */
function scopeOf(
  viewer: string | null,
  muters: string[],
  whitelist: string[] = [],
): ModerationScope {
  return {
    viewer,
    muteGroups: muters.length > 0 ? [{ muters, whitelist }] : [],
    hiders: viewer ? [...muters, viewer] : muters,
  };
}

const GUEST_SCOPE = scopeOf(null, ['mod1']);

function keysOf(rows: readonly { author: string; permlink: string }[]): string[] {
  return rows.map((row) => `${row.author}/${row.permlink}`);
}

async function ensureAccount(trx: Trx, name: string): Promise<void> {
  await trx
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

async function insertObject(trx: Trx, objectId: string): Promise<void> {
  await trx
    .insertInto('objects_core')
    .values({
      object_id: objectId,
      object_type: 'restaurant',
      creator: 'admin',
      transaction_id: `tx-${objectId}`,
      status: 'active',
    })
    .execute();
}

async function insertPost(
  trx: Trx,
  input: {
    author: string;
    permlink: string;
    created: number;
    netRshares?: number;
    objects?: string[];
    mentions?: string[];
  },
): Promise<void> {
  await sql`
    INSERT INTO posts (author, permlink, created_unix, depth, net_rshares, children)
    VALUES (${input.author}, ${input.permlink}, ${input.created}, 0, ${input.netRshares ?? 0}, 0)
  `.execute(trx);
  for (const objectId of input.objects ?? []) {
    await trx
      .insertInto('post_objects')
      .values({ author: input.author, permlink: input.permlink, object_id: objectId })
      .execute();
  }
  for (const account of input.mentions ?? []) {
    await trx
      .insertInto('post_mentions')
      .values({ author: input.author, permlink: input.permlink, account })
      .execute();
  }
}

async function insertThread(
  trx: Trx,
  input: { author: string; permlink: string; created: number; hashtags?: string[] },
): Promise<void> {
  await trx
    .insertInto('threads')
    .values({
      author: input.author,
      permlink: input.permlink,
      parent_author: '',
      parent_permlink: '',
      body: 'body',
      created: null,
      replies: [],
      children: 0,
      depth: 0,
      author_reputation: null,
      deleted: false,
      tickers: [],
      mentions: [],
      hashtags: input.hashtags ?? [],
      links: [],
      images: [],
      threadstorm: false,
      net_rshares: BigInt(1),
      pending_payout_value: null,
      total_payout_value: null,
      percent_hbd: null,
      cashout_time: null,
      bulk_message: false,
      type: 'ecencythreads',
      created_unix: input.created,
      updated_at_unix: input.created,
    })
    .execute();
}

async function mute(trx: Trx, muter: string, muted: string): Promise<void> {
  await trx.insertInto('user_account_mutes').values({ muter, muted }).execute();
}

async function hide(trx: Trx, hider: string, author: string, permlink: string): Promise<void> {
  await trx
    .insertInto('post_hides')
    .values({ hider, author, permlink, hidden_at_unix: 1, event_seq: BigInt(1) })
    .execute();
}

async function follow(trx: Trx, follower: string, following: string): Promise<void> {
  await ensureAccount(trx, follower);
  await ensureAccount(trx, following);
  await trx.insertInto('user_subscriptions').values({ follower, following, bell: null }).execute();
}

function objectFeedScope(moderation: ModerationScope): ObjectPostFeedScope {
  return {
    objectId: OBJECT_ID,
    objectType: 'restaurant',
    newsFeedMode: false,
    newsFilter: null,
    linkedObjectIds: [OBJECT_ID],
    linkUrlPrefixes: [],
    mentionAccounts: [],
    languages: [],
    excludedPostRefs: [],
    pinnedPostRefs: [],
    viewerPinnedPostRefs: [],
    removePostRefs: [],
    moderation,
    newsFeedAuthorsOnly: false,
  };
}

/** `alice/p1`, `alice/p2`, `spam/s1`: every post tagged with the object and mentioning `carol`. */
async function seedPosts(trx: Trx): Promise<void> {
  await insertObject(trx, OBJECT_ID);
  await follow(trx, 'viewer', 'alice');
  await follow(trx, 'viewer', 'spam');
  const shared = { objects: [OBJECT_ID], mentions: ['carol'] };
  await insertPost(trx, { author: 'alice', permlink: 'p1', created: 300, ...shared });
  await insertPost(trx, { author: 'alice', permlink: 'p2', created: 200, ...shared });
  await insertPost(trx, { author: 'spam', permlink: 's1', created: 100, ...shared });
}

const ALL_POST_KEYS = [
  { author: 'alice', permlink: 'p1' },
  { author: 'alice', permlink: 'p2' },
  { author: 'spam', permlink: 's1' },
];

type PostFeed = (trx: Trx, scope: ModerationScope) => Promise<string[]>;

const POST_FEEDS: [name: string, feed: PostFeed, unfiltered: string[]][] = [
  [
    'hub new',
    async (trx, scope) => keysOf(await new HubPostsFeedRepository(asDb(trx)).findNew(scope, null, LIMIT)),
    ['alice/p1', 'alice/p2', 'spam/s1'],
  ],
  [
    'hub trending',
    async (trx, scope) =>
      keysOf(
        await new HubPostsFeedRepository(asDb(trx)).findRanked('net_rshares', 0, scope, null, LIMIT),
      ),
    ['alice/p1', 'alice/p2', 'spam/s1'],
  ],
  [
    'hub hot',
    async (trx, scope) =>
      keysOf(await new HubPostsFeedRepository(asDb(trx)).findRanked('children', 0, scope, null, LIMIT)),
    ['alice/p1', 'alice/p2', 'spam/s1'],
  ],
  [
    'hub my / home',
    async (trx, scope) =>
      keysOf(await new HubPostsFeedRepository(asDb(trx)).findMy('viewer', scope, null, LIMIT)),
    ['alice/p1', 'alice/p2', 'spam/s1'],
  ],
  [
    'hub author',
    async (trx, scope) =>
      keysOf(await new HubPostsFeedRepository(asDb(trx)).findByAuthor('alice', scope, null, LIMIT)),
    ['alice/p1', 'alice/p2'],
  ],
  [
    'hub object',
    async (trx, scope) =>
      keysOf(await new HubPostsFeedRepository(asDb(trx)).findByObject(OBJECT_ID, scope, null, LIMIT)),
    ['alice/p1', 'alice/p2', 'spam/s1'],
  ],
  [
    'mentions',
    async (trx, scope) =>
      keysOf(await new PostsRepository(asDb(trx)).findMentionsFeed('carol', scope, null, LIMIT)),
    ['alice/p1', 'alice/p2', 'spam/s1'],
  ],
  [
    'blog',
    async (trx, scope) =>
      keysOf(await new PostsRepository(asDb(trx)).findUserBlogFeed('alice', scope, null, LIMIT)),
    ['alice/p1', 'alice/p2'],
  ],
  [
    'object posts',
    async (trx, scope) =>
      keysOf(
        await new PostsRepository(asDb(trx)).findObjectPostsFeed(objectFeedScope(scope), null, LIMIT),
      ),
    ['alice/p1', 'alice/p2', 'spam/s1'],
  ],
  [
    'pinned rows',
    async (trx, scope) =>
      keysOf(await new PostsRepository(asDb(trx)).findPostsFeedRowsByKeys(ALL_POST_KEYS, scope)),
    ['alice/p1', 'alice/p2', 'spam/s1'],
  ],
];

type ThreadFeed = (trx: Trx, scope: ModerationScope) => Promise<string[]>;

const THREAD_FEEDS: [name: string, feed: ThreadFeed, unfiltered: string[]][] = [
  [
    'hub threads new',
    async (trx, scope) =>
      keysOf(await new HubThreadsFeedRepository(asDb(trx)).findNew(scope, null, LIMIT)),
    ['alice/t1', 'alice/t2', 'spam/t3'],
  ],
  [
    'hub threads trending',
    async (trx, scope) =>
      keysOf(
        await new HubThreadsFeedRepository(asDb(trx)).findRanked('net_rshares', 0, scope, null, LIMIT),
      ),
    ['alice/t1', 'alice/t2', 'spam/t3'],
  ],
  [
    'hub threads my',
    async (trx, scope) =>
      keysOf(await new HubThreadsFeedRepository(asDb(trx)).findMy('viewer', scope, null, LIMIT)),
    ['alice/t1', 'alice/t2', 'spam/t3'],
  ],
  [
    'hub threads author',
    async (trx, scope) =>
      keysOf(await new HubThreadsFeedRepository(asDb(trx)).findByAuthor('alice', scope, null, LIMIT)),
    ['alice/t1', 'alice/t2'],
  ],
  [
    'hub threads object',
    async (trx, scope) =>
      keysOf(
        await new HubThreadsFeedRepository(asDb(trx)).findByObject(OBJECT_ID, scope, null, LIMIT),
      ),
    ['alice/t1', 'alice/t2', 'spam/t3'],
  ],
  [
    'user threads',
    async (trx, scope) =>
      keysOf(
        await new ThreadsRepository(asDb(trx)).findUserThreadsFeed('alice', scope, null, 'latest', LIMIT),
      ),
    ['alice/t1', 'alice/t2'],
  ],
  [
    'object threads',
    async (trx, scope) =>
      keysOf(
        await new ThreadsRepository(asDb(trx)).findObjectThreadsFeed(
          OBJECT_ID,
          scope,
          null,
          'latest',
          LIMIT,
        ),
      ),
    ['alice/t1', 'alice/t2', 'spam/t3'],
  ],
  [
    'followed objects threads',
    async (trx, scope) =>
      keysOf(
        await new ThreadsRepository(asDb(trx)).findFollowedObjectsThreadsFeed(
          'viewer',
          scope,
          null,
          LIMIT,
        ),
      ),
    ['alice/t1', 'alice/t2', 'spam/t3'],
  ],
];

describeDb('content moderation visibility (db)', () => {
  const db = createTestDb();

  beforeAll(async () => {
    const migrated = await migrateToLatest({ connectionString: resolveTestPostgresUrl() });
    if (migrated.error) {
      throw migrated.error;
    }
  }, 60_000);

  afterAll(async () => {
    await db.destroy();
  });

  async function newFeed(trx: Trx, scope: ModerationScope): Promise<string[]> {
    return keysOf(await new HubPostsFeedRepository(asDb(trx)).findNew(scope, null, LIMIT));
  }

  describe('rules', () => {
    it('a post hidden by a governance moderator is hidden for everyone', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await hide(trx, 'mod1', 'alice', 'p1');

        expect(await newFeed(trx, GUEST_SCOPE)).toEqual(['alice/p2', 'spam/s1']);
        expect(await newFeed(trx, scopeOf('bob', ['mod1']))).toEqual(['alice/p2', 'spam/s1']);
      });
    });

    it('a post hidden by an ordinary user is hidden only for that user', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await hide(trx, 'bob', 'alice', 'p1');

        expect(await newFeed(trx, scopeOf('bob', ['mod1']))).toEqual(['alice/p2', 'spam/s1']);
        expect(await newFeed(trx, GUEST_SCOPE)).toEqual(['alice/p1', 'alice/p2', 'spam/s1']);
        expect(await newFeed(trx, scopeOf('carol', ['mod1']))).toEqual([
          'alice/p1',
          'alice/p2',
          'spam/s1',
        ]);
      });
    });

    it('a post stays hidden while at least one moderator hides it', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await hide(trx, 'mod1', 'alice', 'p1');
        await hide(trx, 'mod2', 'alice', 'p1');
        const bothModerators = scopeOf(null, ['mod1', 'mod2']);

        await trx.deleteFrom('post_hides').where('hider', '=', 'mod1').execute();

        expect(await newFeed(trx, bothModerators)).toEqual(['alice/p2', 'spam/s1']);
      });
    });

    it('a mute by a governance moderator hides every post of the author', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await insertPost(trx, { author: 'spam', permlink: 's2', created: 50 });
        await mute(trx, 'mod1', 'spam');

        expect(await newFeed(trx, GUEST_SCOPE)).toEqual(['alice/p1', 'alice/p2']);
      });
    });

    it('a mute by an ordinary user applies only to that user', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await mute(trx, 'bob', 'spam');

        expect(await newFeed(trx, scopeOf('bob', ['mod1']))).toEqual(['alice/p1', 'alice/p2']);
        expect(await newFeed(trx, GUEST_SCOPE)).toEqual(['alice/p1', 'alice/p2', 'spam/s1']);
      });
    });

    it('the whitelist lifts a governance mute', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await mute(trx, 'mod1', 'spam');

        expect(await newFeed(trx, scopeOf(null, ['mod1'], ['spam']))).toEqual([
          'alice/p1',
          'alice/p2',
          'spam/s1',
        ]);
      });
    });

    it('the whitelist does not lift the viewer own mute', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await mute(trx, 'bob', 'spam');

        expect(await newFeed(trx, scopeOf('bob', ['mod1'], ['spam']))).toEqual([
          'alice/p1',
          'alice/p2',
        ]);
      });
    });

    it('the whitelist does not lift a post hide', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await hide(trx, 'mod1', 'spam', 's1');

        expect(await newFeed(trx, scopeOf(null, ['mod1'], ['spam']))).toEqual([
          'alice/p1',
          'alice/p2',
        ]);
      });
    });

    it('a whitelist exempts only from the mutes of its own governance object', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await mute(trx, 'mod2', 'spam');
        const merged: ModerationScope = {
          viewer: null,
          muteGroups: [
            { muters: ['mod1'], whitelist: ['spam'] },
            { muters: ['mod2'], whitelist: [] },
          ],
          hiders: ['mod1', 'mod2'],
        };

        expect(await newFeed(trx, merged)).toEqual(['alice/p1', 'alice/p2']);
      });
    });

    it('an empty scope filters nothing', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await mute(trx, 'bob', 'spam');
        await hide(trx, 'bob', 'alice', 'p1');

        expect(await newFeed(trx, EMPTY_MODERATION_SCOPE)).toEqual([
          'alice/p1',
          'alice/p2',
          'spam/s1',
        ]);
      });
    });

    it('a mute applies to the exact account name', async () => {
      await withRollback(db, async (trx) => {
        await insertPost(trx, { author: 'spammer', permlink: 'x1', created: 100 });
        await mute(trx, 'mod1', 'spam');

        expect(await newFeed(trx, GUEST_SCOPE)).toEqual(['spammer/x1']);
      });
    });
  });

  describe('post feeds', () => {
    it.each(POST_FEEDS)('%s leaves out hidden posts and muted authors', async (_name, feed, unfiltered) => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await hide(trx, 'mod1', 'alice', 'p1');
        await mute(trx, 'mod1', 'spam');

        expect((await feed(trx, EMPTY_MODERATION_SCOPE)).sort()).toEqual(unfiltered);
        expect(await feed(trx, GUEST_SCOPE)).toEqual(['alice/p2']);
      });
    });

    it('the blog of a muted author is empty', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await mute(trx, 'mod1', 'spam');
        const repo = new PostsRepository(asDb(trx));

        expect(keysOf(await repo.findUserBlogFeed('spam', GUEST_SCOPE, null, LIMIT))).toEqual([]);
        expect(await repo.findUserBlogObjectFacets('spam', GUEST_SCOPE)).toEqual([]);
      });
    });

    it('a reblog of a hidden post does not reach the blog of the reblogger', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        for (const permlink of ['p1', 'p2']) {
          await trx
            .insertInto('post_reblogged_users')
            .values({ author: 'alice', permlink, account: 'carol', reblogged_at_unix: 400 })
            .execute();
        }
        await hide(trx, 'mod1', 'alice', 'p1');

        const rows = await new PostsRepository(asDb(trx)).findUserBlogFeed(
          'carol',
          GUEST_SCOPE,
          null,
          LIMIT,
        );

        expect(keysOf(rows)).toEqual(['alice/p2']);
      });
    });

    it('blog object facets count only visible posts', async () => {
      await withRollback(db, async (trx) => {
        await seedPosts(trx);
        await hide(trx, 'mod1', 'alice', 'p1');

        const facets = await new PostsRepository(asDb(trx)).findUserBlogObjectFacets(
          'alice',
          GUEST_SCOPE,
        );

        expect(facets).toEqual([{ object_id: OBJECT_ID, post_count: 1 }]);
      });
    });
  });

  describe('thread feeds', () => {
    it.each(THREAD_FEEDS)(
      '%s leaves out hidden threads and muted authors',
      async (_name, feed, unfiltered) => {
        await withRollback(db, async (trx) => {
          await insertObject(trx, OBJECT_ID);
          await follow(trx, 'viewer', 'alice');
          await follow(trx, 'viewer', 'spam');
          await trx
            .insertInto('user_object_follows')
            .values({ account: 'viewer', object_id: OBJECT_ID, bell: false })
            .execute();
          await insertThread(trx, { author: 'alice', permlink: 't1', created: 300, hashtags: [OBJECT_ID] });
          await insertThread(trx, { author: 'alice', permlink: 't2', created: 200, hashtags: [OBJECT_ID] });
          await insertThread(trx, { author: 'spam', permlink: 't3', created: 100, hashtags: [OBJECT_ID] });
          await hide(trx, 'mod1', 'alice', 't1');
          await mute(trx, 'mod1', 'spam');

          expect((await feed(trx, EMPTY_MODERATION_SCOPE)).sort()).toEqual(unfiltered);
          expect(await feed(trx, GUEST_SCOPE)).toEqual(['alice/t2']);
        });
      },
    );
  });

  describe('paging', () => {
    async function insertSeries(trx: Trx, count: number): Promise<string[]> {
      const newestFirst: string[] = [];
      for (let i = count; i >= 1; i -= 1) {
        const permlink = `n${String(i).padStart(2, '0')}`;
        await insertPost(trx, { author: 'alice', permlink, created: 1_000 + i });
        newestFirst.push(permlink);
      }
      return newestFirst;
    }

    it('fills the page from older posts when the newest ones are hidden', async () => {
      await withRollback(db, async (trx) => {
        const newestFirst = await insertSeries(trx, 25);
        for (const permlink of newestFirst.slice(0, 5)) {
          await hide(trx, 'mod1', 'alice', permlink);
        }

        const rows = await new HubPostsFeedRepository(asDb(trx)).findNew(GUEST_SCOPE, null, 21);

        expect(rows.map((row) => row.permlink)).toEqual(newestFirst.slice(5));
      });
    });

    it('pages by cursor without losing or repeating posts around hidden ones', async () => {
      await withRollback(db, async (trx) => {
        const newestFirst = await insertSeries(trx, 30);
        await hide(trx, 'mod1', 'alice', newestFirst[9]);
        await hide(trx, 'mod1', 'alice', newestFirst[19]);
        const repo = new HubPostsFeedRepository(asDb(trx));

        const first = await repo.findNew(GUEST_SCOPE, null, 14);
        const last = first[first.length - 1];
        const second = await repo.findNew(
          GUEST_SCOPE,
          { feedAt: last.feed_at, author: last.author, permlink: last.permlink },
          LIMIT,
        );

        expect([...first, ...second].map((row) => row.permlink)).toEqual(
          newestFirst.filter((_, index) => index !== 9 && index !== 19),
        );
      });
    });

    it('a ranked feed drops a hidden post inside the window and keeps the order', async () => {
      await withRollback(db, async (trx) => {
        await insertPost(trx, { author: 'alice', permlink: 'top', created: 1_000, netRshares: 900 });
        await insertPost(trx, { author: 'bob', permlink: 'mid', created: 1_000, netRshares: 500 });
        await insertPost(trx, { author: 'carol', permlink: 'low', created: 1_000, netRshares: 100 });
        await hide(trx, 'mod1', 'alice', 'top');

        const rows = await new HubPostsFeedRepository(asDb(trx)).findRanked(
          'net_rshares',
          500,
          GUEST_SCOPE,
          null,
          LIMIT,
        );

        expect(rows.map((row) => row.permlink)).toEqual(['mid', 'low']);
      });
    });
  });

  describe('ModerationRepository', () => {
    it('blocks a hidden post and any post of a muted author, indexed or not', async () => {
      await withRollback(db, async (trx) => {
        await hide(trx, 'mod1', 'alice', 'p1');
        await mute(trx, 'mod1', 'spam');
        const repo = new ModerationRepository(asDb(trx));

        expect(await repo.isBlocked('alice', 'p1', GUEST_SCOPE)).toBe(true);
        expect(await repo.isBlocked('spam', 'not-indexed', GUEST_SCOPE)).toBe(true);
        expect(await repo.isBlocked('alice', 'p2', GUEST_SCOPE)).toBe(false);
        expect(await repo.isBlocked('alice', 'p1', EMPTY_MODERATION_SCOPE)).toBe(false);
      });
    });

    it('tells a muted account from a whitelisted one', async () => {
      await withRollback(db, async (trx) => {
        await mute(trx, 'mod1', 'spam');
        const repo = new ModerationRepository(asDb(trx));

        expect(await repo.isAuthorMuted('spam', GUEST_SCOPE)).toBe(true);
        expect(await repo.isAuthorMuted('alice', GUEST_SCOPE)).toBe(false);
        expect(await repo.isAuthorMuted('spam', scopeOf(null, ['mod1'], ['spam']))).toBe(false);
      });
    });

    it('returns the blocked keys of a batch', async () => {
      await withRollback(db, async (trx) => {
        await hide(trx, 'bob', 'alice', 'c1');
        await mute(trx, 'mod1', 'spam');
        const repo = new ModerationRepository(asDb(trx));

        const blocked = await repo.findBlockedKeys(
          [
            { author: 'alice', permlink: 'c1' },
            { author: 'alice', permlink: 'c2' },
            { author: 'spam', permlink: 'c3' },
          ],
          scopeOf('bob', ['mod1']),
        );

        expect([...blocked].sort()).toEqual(['alice/c1', 'spam/c3']);
      });
    });
  });

  describe('settings lists', () => {
    it('hidden posts of an account: newest hide first, own hides only, title when indexed', async () => {
      await withRollback(db, async (trx) => {
        await sql`
          INSERT INTO posts (author, permlink, created_unix, depth, net_rshares, children, title)
          VALUES ('alice', 'p1', 50, 0, 0, 0, 'First post')
        `.execute(trx);
        const hides: [hider: string, author: string, permlink: string, at: number][] = [
          ['bob', 'alice', 'p1', 100],
          ['bob', 'ghost', 'x', 200],
          ['mod1', 'alice', 'p1', 300],
          ['carol', 'alice', 'p9', 400],
        ];
        for (const [hider, author, permlink, at] of hides) {
          await trx
            .insertInto('post_hides')
            .values({ hider, author, permlink, hidden_at_unix: at, event_seq: BigInt(at) })
            .execute();
        }
        const repo = new PostHidesRepository(asDb(trx));

        expect(await repo.listByHider('bob', null, LIMIT)).toEqual([
          { author: 'ghost', permlink: 'x', hidden_at_unix: 200, title: null },
          { author: 'alice', permlink: 'p1', hidden_at_unix: 100, title: 'First post' },
        ]);
        expect(
          await repo.listByHider('bob', { hiddenAtUnix: 200, author: 'ghost', permlink: 'x' }, LIMIT),
        ).toEqual([{ author: 'alice', permlink: 'p1', hidden_at_unix: 100, title: 'First post' }]);
      });
    });

    it('muted accounts of an account: own mutes only, by name, paged after a name', async () => {
      await withRollback(db, async (trx) => {
        await mute(trx, 'bob', 'spam');
        await mute(trx, 'bob', 'alice');
        await mute(trx, 'bob', 'zed');
        await mute(trx, 'mod1', 'vip');
        const repo = new UserAccountMutesRepository(asDb(trx));

        expect(await repo.listMutedByMuter('bob', null, LIMIT)).toEqual(['alice', 'spam', 'zed']);
        expect(await repo.listMutedByMuter('bob', 'alice', 1)).toEqual(['spam']);
      });
    });
  });

  describe('unread reply counters', () => {
    const ownerScope = scopeOf('alice', ['mod1']);

    it('post replies: skips replies of muted authors and hidden replies', async () => {
      await withRollback(db, async (trx) => {
        await insertPost(trx, { author: 'alice', permlink: 'root', created: 100 });
        for (const [author, permlink] of [
          ['spam', 'r1'],
          ['bob', 'r2'],
          ['bob', 'r3'],
        ]) {
          await trx
            .insertInto('post_replies')
            .values({
              author,
              permlink,
              root_author: 'alice',
              root_permlink: 'root',
              parent_author: 'alice',
              parent_permlink: 'root',
              created_unix: 200,
            })
            .execute();
        }
        await mute(trx, 'mod1', 'spam');
        await hide(trx, 'alice', 'bob', 'r2');
        const repo = new PostRepliesRepository(asDb(trx));

        expect(await repo.countUnreadOnUserPosts('alice', null, EMPTY_MODERATION_SCOPE)).toBe(3);
        expect(await repo.countUnreadOnUserPosts('alice', null, ownerScope)).toBe(1);
      });
    });

    it('thread replies: skips replies of muted authors and hidden replies', async () => {
      await withRollback(db, async (trx) => {
        await insertThread(trx, { author: 'alice', permlink: 'root', created: 100 });
        for (const [author, permlink] of [
          ['spam', 'r1'],
          ['bob', 'r2'],
          ['bob', 'r3'],
        ]) {
          await trx
            .insertInto('thread_replies')
            .values({
              author,
              permlink,
              parent_author: 'alice',
              parent_permlink: 'root',
              created_unix: 200,
            })
            .execute();
        }
        await mute(trx, 'mod1', 'spam');
        await hide(trx, 'alice', 'bob', 'r2');
        const repo = new ThreadRepliesRepository(asDb(trx));

        expect(await repo.countUnreadOnUserThreads('alice', null, EMPTY_MODERATION_SCOPE)).toBe(3);
        expect(await repo.countUnreadOnUserThreads('alice', null, ownerScope)).toBe(1);
      });
    });
  });
});
