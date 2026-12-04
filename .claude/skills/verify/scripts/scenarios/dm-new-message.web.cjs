'use strict';
/**
 * Real UI send as alice through a stubbed Hive Keychain: `requestBroadcast` hands the signed ops to the
 * chain-indexer harness (`replay-ops.scenario.ts`), which indexes them into the test DB, then answers
 * with a fake tx id (trx confirmation times out after 10 s, as without the notifications service).
 * Checks that a new message shows in the open thread (main window), not only in the channel list.
 *
 * Prereqs: test DB + query-api + `next dev -p 3991` (SKILL.md §1–4), accounts alice/bob/carol in
 * `accounts_current`, then `dm-new-message.scenario.ts seed`. Env: START (first URL), TAG (text
 * suffix), PEER (new-DM peer, default carol). The web signs with the testnet OSL id, so the replay
 * runs with ODL_NETWORK=testnet.
 */
const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '../../../../..');
const NM = path.join(REPO, 'node_modules');
const req = (id) => require(require.resolve(id, { paths: [NM, path.join(NM, '.pnpm/node_modules')] }));
const { chromium } = req('playwright');
const { SignJWT } = req('jose');

const BASE = 'http://localhost:3991';
const OPS_FILE = path.join(require('os').tmpdir(), 'odl-verify-replay-ops.json');
let replayCount = 0;

function replay(ops) {
  fs.writeFileSync(OPS_FILE, JSON.stringify(ops));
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

async function token(user) {
  return new SignJWT({ typ: 'access' }).setProtectedHeader({ alg: 'HS256' }).setSubject(user)
    .setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode('verify-only-secret-1234'));
}

async function send(page, text) {
  const editor = page.locator('main [contenteditable="true"]').first();
  await editor.click();
  await page.keyboard.type(text);
  await page.getByRole('button', { name: 'Send', exact: true }).last().click();
  const dialog = page.getByRole('dialog');
  if (await dialog.isVisible({ timeout: 3000 }).catch(() => false)) {
    await dialog.getByRole('button', { name: 'Send', exact: true }).click();
  }
}

async function threadHas(page, text, timeout = 40_000) {
  // Message list = the scroll container of the open thread (main window), not the channel list.
  return page.waitForFunction(
    (t) => [...document.querySelectorAll('main div.overflow-y-auto.px-4.py-3')]
      .filter((el) => el.querySelector(':scope > div.h-px[aria-hidden]'))
      .some((el) => el.textContent.includes(t)),
    text,
    { timeout },
  ).then(() => true, () => false);
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies([{ name: 'odl_access', value: await token('alice'), url: BASE }]);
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

  console.log('A. ?peer=bob with an existing DM');
  await page.goto(process.env.START ? BASE + process.env.START : `${BASE}/@alice/messages?peer=bob`, { waitUntil: 'networkidle', timeout: 240_000 });
  await page.waitForFunction(() => [...document.querySelectorAll('main [contenteditable]')]
    .some((e) => Object.keys(e).some((k) => k.startsWith('__react'))), null, { timeout: 180_000 });
  console.log('  url:', page.url().replace(BASE, ''));
  console.log('  history shown in thread:', await threadHas(page, 'first message to bob', 5000));

  console.log('B. send in the existing channel');
  await send(page, 'second via ui' + (process.env.TAG ?? ''));
  console.log('  new message in thread:', await threadHas(page, 'second via ui' + (process.env.TAG ?? '')));
  await page.screenshot({ path: path.join(require('os').tmpdir(), 'dm-after-send.png') });

  console.log('C. first message to carol (?peer=' + (process.env.PEER ?? 'carol') + ' draft)');
  await page.goto(`${BASE}/@alice/messages?peer=${process.env.PEER ?? 'carol'}`, { waitUntil: 'networkidle', timeout: 240_000 });
  await page.waitForFunction(() => [...document.querySelectorAll('main [contenteditable]')]
    .some((e) => Object.keys(e).some((k) => k.startsWith('__react'))), null, { timeout: 180_000 });
  console.log('  url before send:', page.url().replace(BASE, ''));
  await send(page, 'hello carol via ui' + (process.env.TAG ?? ''));
  console.log('  new message in thread:', await threadHas(page, 'hello carol via ui' + (process.env.TAG ?? '')));
  console.log('  url after send:', page.url().replace(BASE, ''));
  await page.screenshot({ path: path.join(require('os').tmpdir(), 'dm-after-first-send.png') });

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
