import type { Kysely } from 'kysely';
import type { OdlDatabase } from '@opden-data-layer/odl-db-types';
import { createTestDb } from '@opden-data-layer/test-postgres';

import { E2E_GOVERNANCE_MODERATOR } from '../support/e2e-env';
import {
  hidePost,
  insertAccount,
  insertRootPost,
  muteAccount,
  resetModeration,
} from '../support/fixtures/moderation';

const ALICE = 'e2e-mod-alice';
const SPAM = 'e2e-mod-spam';
const BOB = 'e2e-mod-bob';
const ACCOUNTS = [ALICE, SPAM, BOB, E2E_GOVERNANCE_MODERATOR];
const NOT_FOUND = 404;
const OK = 200;
/** Feed routes are `POST` without `@HttpCode`: Nest answers 201. */
const FEED_OK = 201;

type FeedPage = { items: { author: string; permlink: string }[] };

function viewerHeaders(viewer?: string): Record<string, string> {
  return viewer ? { 'X-Viewer': viewer } : {};
}

async function getPostStatus(author: string, permlink: string, viewer?: string): Promise<number> {
  const res = await fetch(`${process.env['E2E_BASE_URL']}/query/v1/posts/${author}/${permlink}`, {
    headers: viewerHeaders(viewer),
  });
  return res.status;
}

async function postFeedKeys(path: string, body: unknown, viewer?: string): Promise<string[]> {
  const res = await fetch(`${process.env['E2E_BASE_URL']}/query/v1${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...viewerHeaders(viewer) },
    body: JSON.stringify(body),
  });
  expect(res.status).toBe(FEED_OK);
  const page = (await res.json()) as FeedPage;
  return page.items
    .filter((item) => ACCOUNTS.includes(item.author))
    .map((item) => `${item.author}/${item.permlink}`);
}

const newFeedKeys = (viewer?: string) =>
  postFeedKeys('/feed/posts', { filter: { kind: 'new' }, limit: 50 }, viewer);

describe('query-api content moderation (e2e)', () => {
  let db: Kysely<OdlDatabase>;

  beforeAll(async () => {
    db = createTestDb();
    await resetModeration(db, ACCOUNTS);
    for (const account of [ALICE, SPAM]) {
      await insertAccount(db, account);
    }
    await insertRootPost(db, { author: ALICE, permlink: 'p1', ageSec: 30 });
    await insertRootPost(db, { author: ALICE, permlink: 'p2', ageSec: 20 });
    await insertRootPost(db, { author: ALICE, permlink: 'p3', ageSec: 15 });
    await insertRootPost(db, { author: SPAM, permlink: 's1', ageSec: 10 });

    await hidePost(db, { hider: E2E_GOVERNANCE_MODERATOR, author: ALICE, permlink: 'p1' });
    await muteAccount(db, { muter: E2E_GOVERNANCE_MODERATOR, muted: SPAM });
    await hidePost(db, { hider: BOB, author: ALICE, permlink: 'p2' });
  });

  afterAll(async () => {
    await resetModeration(db, ACCOUNTS);
    await db.destroy();
  });

  it('TC-070: a post hidden by a moderator is gone from the direct link and the feed', async () => {
    expect(await getPostStatus(ALICE, 'p1')).toBe(NOT_FOUND);
    expect(await getPostStatus(ALICE, 'p3')).toBe(OK);

    const keys = await newFeedKeys();
    expect(keys).not.toContain(`${ALICE}/p1`);
    expect(keys).toContain(`${ALICE}/p3`);
  });

  it('TC-071: an author muted by a moderator disappears completely', async () => {
    expect(await getPostStatus(SPAM, 's1')).toBe(NOT_FOUND);
    expect(await postFeedKeys(`/users/${SPAM}/blog`, { limit: 20 })).toEqual([]);
    expect(await newFeedKeys()).toEqual([`${ALICE}/p3`, `${ALICE}/p2`]);
  });

  it('TC-072: a personal hide applies only to the account that made it', async () => {
    expect(await getPostStatus(ALICE, 'p2', BOB)).toBe(NOT_FOUND);
    expect(await getPostStatus(ALICE, 'p2')).toBe(OK);

    expect(await newFeedKeys(BOB)).toEqual([`${ALICE}/p3`]);
    expect(await newFeedKeys()).toEqual([`${ALICE}/p3`, `${ALICE}/p2`]);
  });
});
