'use strict';
/**
 * Hide post + mute account through the real UI with a stubbed Hive Keychain: `requestBroadcast`
 * hands the signed ops to the chain-indexer harness (`replay-ops.scenario.ts`), which indexes them
 * into the test DB (docs/spec/content-moderation.md).
 *
 * A. moderator `vmod-mod` hides vmod-alice/post-1 from the post menu → card leaves the feed, a guest
 *    gets 404 on the direct link, Settings → Hidden posts → Unhide brings the post back.
 * B. `vmod-bob` mutes `vmod-spam` from the post menu (confirm dialog) → cards leave the feed,
 *    Settings → Muted users → Unmute brings them back.
 *
 * Prereqs: test DB + query-api with GOVERNANCE_OBJECT_ID=vmod-governance + `next dev -p 3991`
 * (SKILL.md §1–4), then `content-moderation.scenario.ts seed` and `reset`. The web signs with the
 * testnet OSL id, so the replay runs with ODL_NETWORK=testnet.
 */
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '../../../../..');
const NM = path.join(REPO, 'node_modules');
const req = (id) => require(require.resolve(id, { paths: [NM, path.join(NM, '.pnpm/node_modules')] }));
const { chromium } = req('playwright');
const { SignJWT } = req('jose');

const BASE = 'http://localhost:3991';
const OPS_FILE = path.join(os.tmpdir(), 'odl-verify-replay-ops.json');
const SHOTS = process.env.SHOTS_DIR ?? os.tmpdir();
const PG_CONTAINER = process.env.PG_CONTAINER ?? 'odl-test-postgres-test-1';
const NAV_TIMEOUT_MS = 240_000;
const HYDRATE_TIMEOUT_MS = 180_000;
const UI_TIMEOUT_MS = 60_000;
/** No notifications service in this setup: the web resets cache tags after the confirmation timeout. */
const CACHE_RESET_WAIT_MS = 12_000;
const NOT_FOUND_TEXT = 'Page not found';
const BLOG_CACHE_ATTEMPTS = 5;
const BLOG_CACHE_RETRY_MS = 20_000;
let replayCount = 0;
let failures = 0;

function check(label, ok, detail = '') {
  if (!ok) failures += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}

function replay(ops) {
  fs.writeFileSync(OPS_FILE, JSON.stringify(ops));
  console.log('  [keychain] ops:', JSON.stringify(ops));
  const env = {
    ...process.env,
    POSTGRES_HOST: '127.0.0.1', POSTGRES_PORT: '55432', POSTGRES_DATABASE: 'test',
    POSTGRES_USER: 'test', POSTGRES_PASSWORD: 'test', REDIS_URI: 'redis://127.0.0.1:56379',
    NODE_PATH: NM, TS_NODE_PROJECT: 'tsconfig.base.json', TS_NODE_BASEURL: '.', TS_NODE_TRANSPILE_ONLY: '1',
    TS_NODE_COMPILER_OPTIONS: '{"module":"commonjs","moduleResolution":"bundler","ignoreDeprecations":"6.0"}',
    REPLAY_OPS_FILE: OPS_FILE, ODL_NETWORK: 'testnet',
  };
  const r = spawnSync('node', [
    '-r', 'ts-node/register', '-r', './node_modules/.pnpm/node_modules/tsconfig-paths/register',
    '.claude/skills/verify/scripts/indexer-harness.ts', '.claude/skills/verify/scripts/scenarios/replay-ops.scenario.ts', 'replay',
  ], { cwd: REPO, env, encoding: 'utf8' });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('replayed'));
  console.log('  [indexer]', line ?? `FAILED ${(r.stderr || '').slice(-400)}`);
  replayCount += 1;
  return `fake-tx-${Date.now()}-${replayCount}`;
}

/** Rows of a fixed query on the disposable test DB, as `a|b|c` lines. */
function dbRows(query) {
  const r = spawnSync('docker', ['exec', '-i', PG_CONTAINER, 'psql', '-U', 'test', '-d', 'test', '-q', '-t', '-A'], {
    input: query, encoding: 'utf8',
  });
  return (r.stdout || '').split('\n').map((l) => l.trim()).filter(Boolean);
}

async function token(user) {
  return new SignJWT({ typ: 'access' }).setProtectedHeader({ alg: 'HS256' }).setSubject(user)
    .setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode('verify-only-secret-1234'));
}

async function signedIn(browser, user) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies([{ name: 'odl_access', value: await token(user), url: BASE }]);
  await context.exposeFunction('__replayOps', (ops) => replay(ops));
  await context.addInitScript(() => {
    localStorage.setItem('odl_keychain_active', '1');
    window.hive_keychain = {
      requestHandshake: (cb) => cb && cb(),
      requestBroadcast: (account, ops, key, cb) => {
        window.__replayOps(ops).then((id) => cb({ success: true, result: { id } }));
      },
    };
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
  return page;
}

async function open(page, urlPath, hydrateSelector) {
  const response = await page.goto(BASE + urlPath, { waitUntil: 'networkidle', timeout: NAV_TIMEOUT_MS });
  if (hydrateSelector) {
    await page.waitForFunction(
      (selector) => [...document.querySelectorAll(selector)]
        .some((el) => Object.keys(el).some((k) => k.startsWith('__reactProps'))),
      hydrateSelector,
      { timeout: HYDRATE_TIMEOUT_MS },
    );
  }
  return response ? response.status() : null;
}

/**
 * Opens a blog and waits until it shows `expected` cards: the scenario `reset` step edits the DB
 * directly, so the web's query cache (60 s) can still hold the previous run's feed.
 */
async function openBlog(page, urlPath, expected) {
  for (let attempt = 0; attempt < BLOG_CACHE_ATTEMPTS; attempt += 1) {
    await open(page, urlPath, 'main article button');
    if ((await page.locator('main article').count()) === expected) return;
    await page.waitForTimeout(BLOG_CACHE_RETRY_MS);
  }
}

const card = (page, title) => page.locator('main article').filter({ hasText: title });
const cardCount = (page, title) => card(page, title).count();

async function openMenu(page, title) {
  await card(page, title).first().getByRole('button', { name: 'Post actions' }).click();
}

async function gone(locator) {
  return locator.first().waitFor({ state: 'detached', timeout: UI_TIMEOUT_MS }).then(() => true, () => false);
}

/**
 * What a signed-out visitor gets on a post link. The page streams, so a missing post answers 200 with
 * the not-found UI (same as a permlink that never existed) — the check is on the content.
 */
async function guestSeesPost(browser, urlPath, bodyText) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await open(page, urlPath);
  // The not-found UI of a streamed page is rendered by the client after hydration.
  await page.waitForFunction(
    ([expected, notFound]) => document.body.innerText.includes(expected) || document.body.innerText.includes(notFound),
    [bodyText, NOT_FOUND_TEXT],
    { timeout: UI_TIMEOUT_MS },
  ).catch(() => undefined);
  const text = await page.locator('body').innerText();
  await context.close();
  return { body: text.includes(bodyText), notFound: text.includes(NOT_FOUND_TEXT) };
}

const isOpen = (seen) => seen.body && !seen.notFound;
const isNotFound = (seen) => !seen.body && seen.notFound;

(async () => {
  const browser = await chromium.launch();

  console.log('A. moderator hides a post from the post menu (TC-073)');
  const mod = await signedIn(browser, 'vmod-mod');
  await openBlog(mod, '/@vmod-alice', 3);
  check('blog shows 3 posts of vmod-alice', (await mod.locator('main article').count()) === 3,
    `cards: ${await mod.locator('main article').count()}`);
  await openMenu(mod, 'vmod-alice post 1');
  await mod.screenshot({ path: path.join(SHOTS, 'moderation-a1-menu.png') });
  const hideRow = mod.getByRole('menuitem', { name: 'Hide post' });
  check('"Hide post" is enabled', await hideRow.isEnabled());
  check('"Mute @vmod-alice" is offered', await mod.getByRole('menuitem', { name: 'Mute @vmod-alice' }).isEnabled());
  await hideRow.click();
  check('card leaves the feed', await gone(card(mod, 'vmod-alice post 1')));
  check('other cards stay', (await cardCount(mod, 'vmod-alice post 2')) === 1 && (await cardCount(mod, 'vmod-alice post 3')) === 1);
  check('post_hides row written by the indexer',
    dbRows("select hider||'|'||author||'|'||permlink from post_hides").join(',') === 'vmod-mod|vmod-alice|post-1',
    dbRows("select hider||'|'||author||'|'||permlink from post_hides").join(','));
  await mod.screenshot({ path: path.join(SHOTS, 'moderation-a2-hidden.png') });
  await mod.waitForTimeout(CACHE_RESET_WAIT_MS);
  const guestHidden = await guestSeesPost(browser, '/@vmod-alice/post-1', 'Body of post 1 by vmod-alice');
  check('guest direct link → not found, no post body', isNotFound(guestHidden), JSON.stringify(guestHidden));
  check('guest direct link to another post opens',
    isOpen(await guestSeesPost(browser, '/@vmod-alice/post-2', 'Body of post 2 by vmod-alice')));

  console.log('A2. Settings → Hidden posts → Unhide');
  await open(mod, '/hidden-posts', 'li button');
  const hiddenRow = mod.locator('li').filter({ hasText: 'vmod-alice post 1' });
  check('hidden post listed with its title', (await hiddenRow.count()) === 1);
  await mod.screenshot({ path: path.join(SHOTS, 'moderation-a3-hidden-posts.png') });
  await hiddenRow.getByRole('button', { name: 'Unhide' }).click();
  check('row leaves the list', await gone(hiddenRow));
  check('empty state shown', await mod.getByText('You have not hidden any posts.').isVisible().catch(() => false));
  check('post_hides row removed', dbRows('select count(*) from post_hides').join('') === '0');
  await mod.waitForTimeout(CACHE_RESET_WAIT_MS);
  check('guest direct link opens again',
    isOpen(await guestSeesPost(browser, '/@vmod-alice/post-1', 'Body of post 1 by vmod-alice')));
  await openBlog(mod, '/@vmod-alice', 3);
  check('post is back in the blog', (await cardCount(mod, 'vmod-alice post 1')) === 1);
  await mod.context().close();

  console.log('B. user mutes an account from the post menu (TC-074)');
  const bob = await signedIn(browser, 'vmod-bob');
  await openBlog(bob, '/@vmod-spam', 2);
  check('blog shows 2 posts of vmod-spam', (await bob.locator('main article').count()) === 2,
    `cards: ${await bob.locator('main article').count()}`);
  await openMenu(bob, 'vmod-spam post 1');
  await bob.getByRole('menuitem', { name: 'Mute @vmod-spam' }).click();
  const dialog = bob.getByRole('dialog');
  check('confirm dialog opens', await dialog.getByText('Mute @vmod-spam?').isVisible().catch(() => false));
  check('nothing broadcast before confirm', dbRows('select count(*) from user_account_mutes').join('') === '0');
  await bob.screenshot({ path: path.join(SHOTS, 'moderation-b1-confirm.png') });
  await dialog.getByRole('button', { name: 'Mute', exact: true }).click();
  check('all cards of the author leave the feed', await gone(bob.locator('main article')));
  check('user_account_mutes row written by the indexer',
    dbRows("select muter||'|'||muted from user_account_mutes").join(',') === 'vmod-bob|vmod-spam',
    dbRows("select muter||'|'||muted from user_account_mutes").join(','));
  await bob.waitForTimeout(CACHE_RESET_WAIT_MS);
  await bob.screenshot({ path: path.join(SHOTS, 'moderation-b2-muted-profile.png') });
  check('profile offers Unmute', await bob.getByRole('button', { name: 'Unmute', exact: true }).first().isVisible().catch(() => false));
  check('guest still opens a post of vmod-spam (personal mute)',
    isOpen(await guestSeesPost(browser, '/@vmod-spam/post-1', 'Body of post 1 by vmod-spam')));

  console.log('B2. Settings → Muted users → Unmute');
  await open(bob, '/muted-users', 'li button');
  const mutedRow = bob.locator('li').filter({ hasText: 'vmod-spam' });
  check('muted account listed', (await mutedRow.count()) === 1);
  await bob.screenshot({ path: path.join(SHOTS, 'moderation-b3-muted-users.png') });
  await mutedRow.getByRole('button', { name: 'Unmute' }).click();
  check('row leaves the list', await gone(mutedRow));
  check('user_account_mutes row removed', dbRows('select count(*) from user_account_mutes').join('') === '0');
  await bob.waitForTimeout(CACHE_RESET_WAIT_MS);
  await openBlog(bob, '/@vmod-spam', 2);
  check('posts are back in the blog', (await bob.locator('main article').count()) === 2,
    `cards: ${await bob.locator('main article').count()}`);
  await bob.context().close();

  await browser.close();
  console.log(failures === 0 ? 'ALL PASS' : `${failures} FAILED`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
