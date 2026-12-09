'use strict';
/**
 * Signed offers as objects in the web (docs/spec/obl/offer-objects.md), after
 * `signed-offer-objects.scenario.ts` seed → sign → rate → probe. Production build on :3991 (mainnet ids).
 *   A. Market /business/offers and /business/requests list offer pages as ObjectCards (+ author filter).
 *   B. /object/vso-sync-page: description → for agents → Commitments with the sign panel; rating is
 *      read-only with a hint for a stranger (dave) and the author (bob), open for the signer (carol).
 *   C. bob → Manage → vso-lonely → "Create offer page" through a stubbed Keychain; the signed ops are
 *      indexed by `replay-ops.scenario.ts` (one transaction) and the browser lands on the new page.
 * Screenshots at 1280 / 768 / 390 go to SHOTS (default: os tmpdir/signed-offer-shots).
 */
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');

const REPO = path.resolve(__dirname, '../../../../..');
const NM = path.join(REPO, 'node_modules');
const req = (id) => require(require.resolve(id, { paths: [NM, path.join(NM, '.pnpm/node_modules')] }));
const { chromium } = req('playwright');
const { SignJWT } = req('jose');

const BASE = process.env.VERIFY_WEB_URL ?? 'http://localhost:3991';
const SHOTS = process.env.SHOTS ?? path.join(os.tmpdir(), 'signed-offer-shots');
const OPS_FILE = path.join(os.tmpdir(), 'odl-verify-replay-ops.json');
const REDIS_URI = process.env.REDIS_URI ?? 'redis://127.0.0.1:56379';
const WIDTHS = [1280, 768, 390];
const PAGE_ID = 'vso-sync-page';
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(label, ok, detail = '') {
  results.push({ label, ok });
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
}

function replay(ops) {
  fs.writeFileSync(OPS_FILE, JSON.stringify(ops));
  const env = {
    ...process.env,
    POSTGRES_HOST: '127.0.0.1', POSTGRES_PORT: '55432', POSTGRES_DATABASE: 'test',
    POSTGRES_USER: 'test', POSTGRES_PASSWORD: 'test', REDIS_URI,
    NODE_PATH: NM, TS_NODE_PROJECT: 'tsconfig.base.json', TS_NODE_BASEURL: '.', TS_NODE_TRANSPILE_ONLY: '1',
    TS_NODE_COMPILER_OPTIONS: '{"module":"commonjs","moduleResolution":"bundler","ignoreDeprecations":"6.0"}',
    REPLAY_OPS_FILE: OPS_FILE, ODL_NETWORK: 'mainnet',
  };
  // Async: a blocking spawn would freeze Playwright while the click that triggered the broadcast waits.
  return new Promise((resolve) => {
    const child = spawn('node', [
      '-r', 'ts-node/register', '-r', './node_modules/.pnpm/node_modules/tsconfig-paths/register',
      '.claude/skills/verify/scripts/indexer-harness.ts', '.claude/skills/verify/scripts/scenarios/replay-ops.scenario.ts', 'replay',
    ], { cwd: REPO, env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', () => {
      const line = out.split('\n').find((l) => l.startsWith('replayed'));
      console.log('  [indexer]', line ?? `FAILED ${out.slice(-600)}`);
      for (const warn of out.split('\n').filter((l) => /rejected/.test(l))) console.log('  [indexer]', warn.replace(/\x1b\[[0-9;]*m/g, '').slice(0, 200));
      resolve(`fake-tx-${Date.now()}`);
    });
  });
}

async function token(user) {
  return new SignJWT({ typ: 'access' }).setProtectedHeader({ alg: 'HS256' }).setSubject(user)
    .setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode('verify-only-secret-1234'));
}

async function contextAs(browser, user, width, { keychain = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  if (user) await context.addCookies([{ name: 'odl_access', value: await token(user), url: BASE }]);
  if (keychain) {
    await context.exposeFunction('__replayOps', (ops) => replay(ops));
    await context.addInitScript(() => {
      localStorage.setItem('odl_keychain_active', '1');
      window.hive_keychain = {
        requestHandshake: (cb) => cb && cb(),
        requestSignBuffer: (_u, _m, _k, cb) => cb({ success: true, result: 'stub-signature' }),
        requestBroadcast: (_account, ops, _key, cb) => {
          window.__opsSent = ops;
          window.__replayOps(ops).then((id) => cb({ success: true, result: { id } }));
        },
      };
    });
  }
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/:7200\/notifications|favicon|ERR_CONNECTION_REFUSED/.test(m.text())) {
      console.log('  [console.error]', m.text().slice(0, 200));
    }
  });
  return { context, page };
}

async function hydrated(page, selector) {
  await page.waitForFunction(
    (s) => [...document.querySelectorAll(s)].some((el) => Object.keys(el).some((k) => k.startsWith('__react'))),
    selector,
    { timeout: 120_000 },
  );
}

async function market(browser) {
  console.log('A. Market');
  for (const width of WIDTHS) {
    const { context, page } = await contextAs(browser, 'dave', width);
    await page.goto(`${BASE}/business/offers`, { waitUntil: 'networkidle', timeout: 180_000 });
    const hrefs = await page.$$eval('a[href^="/object/"]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
    if (width === 1280) {
      check('offers list links the offer page', hrefs.includes(`/object/${PAGE_ID}`), hrefs.join(', '));
      check('no request page among offers', !hrefs.includes('/object/vso-logo-page'));
      const cardText = await page.locator(`a[href="/object/${PAGE_ID}"]`).first().locator('xpath=ancestor::*[self::article or self::li][1]').innerText().catch(() => '');
      console.log('  card text:', cardText.replace(/\s+/g, ' ').slice(0, 200));
    }
    await page.screenshot({ path: path.join(SHOTS, `market-offers-${width}.png`), fullPage: false });
    await context.close();
  }
  const { context, page } = await contextAs(browser, null, 1280);
  await page.goto(`${BASE}/business/offers?author=alice`, { waitUntil: 'networkidle', timeout: 180_000 });
  const aliceOffers = await page.$$eval('a[href^="/object/"]', (as) => as.map((a) => a.getAttribute('href')));
  check('author=alice on offers shows no bob pages', !aliceOffers.includes(`/object/${PAGE_ID}`), aliceOffers.join(', ') || 'empty');
  await page.goto(`${BASE}/business/requests?author=alice`, { waitUntil: 'networkidle', timeout: 180_000 });
  const requests = await page.$$eval('a[href^="/object/"]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
  check('requests list shows alice request page', requests.includes('/object/vso-logo-page'), requests.join(', '));
  await page.screenshot({ path: path.join(SHOTS, 'market-requests-1280.png') });
  await context.close();
}

async function offerPage(browser) {
  console.log('B. Offer page');
  for (const [user, widths] of [['dave', WIDTHS], ['carol', [1280]], ['bob', [1280]]]) {
    for (const width of widths) {
      const { context, page } = await contextAs(browser, user, width);
      const res = await page.goto(`${BASE}/object/${PAGE_ID}`, { waitUntil: 'networkidle', timeout: 180_000 });
      await hydrated(page, 'button');
      const main = await page.locator('body').innerText();
      if (width === 1280 || user === 'dave') {
        const iDesc = main.indexOf('Keeps your objects up to date');
        const iAgent = main.indexOf('For AI agents');
        const iCommit = main.indexOf('Commitments');
        const hint = main.includes('Only accounts with a signed contract on this offer can rate it.');
        console.log(`  ${user}@${width}: status=${res && res.status()} desc=${iDesc} agents=${iAgent} commitments=${iCommit} hint=${hint}`);
        if (width === 1280) {
          check(`${user}: description → agents → commitments`, iDesc >= 0 && iDesc < iAgent && iAgent < iCommit);
          check(`${user}: both tariffs listed`, main.includes('X Sync Pro') && main.includes('X Sync'));
          check(`${user}: rating hint ${user === 'carol' ? 'hidden' : 'shown'}`, user === 'carol' ? !hint : hint);
          const signSnippet = main.slice(iCommit, iCommit + 900).replace(/\s+/g, ' ');
          console.log(`  ${user} commitments: ${signSnippet.slice(0, 400)}`);
        }
      }
      await page.screenshot({ path: path.join(SHOTS, `offer-page-${user}-${width}.png`), fullPage: true });
      await context.close();
    }
  }
}

async function createPage(browser) {
  console.log('C. Manage → Create offer page (bob, vso-lonely)');
  const offerId = process.env.LONELY_OFFER ?? 'vso-lonely';
  const { context, page } = await contextAs(browser, 'bob', 1280, { keychain: true });
  await page.goto(`${BASE}/business/manage/offers/${offerId}`, { waitUntil: 'networkidle', timeout: 180_000 });
  const button = page.getByRole('button', { name: 'Create offer page' });
  await hydrated(page, 'button');
  check('Manage shows Create offer page for an offer without a page', await button.isVisible());
  await button.click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await dialog.getByLabel('Page name').fill('Lonely offer — now with a page');
  await dialog.getByLabel('Description for people').fill('A page created from Manage in the verification run.');
  await dialog.getByLabel('Description for AI agents').fill('Call it with a service order.');
  await dialog.getByLabel('Reference price').fill('$5 per run');
  await page.screenshot({ path: path.join(SHOTS, 'manage-create-dialog-1280.png') });
  await dialog.getByRole('button', { name: 'Create offer page' }).click();
  await page.waitForURL(/\/object\//, { timeout: 120_000 }).catch(() => {});
  const url = page.url().replace(BASE, '');
  const opsSent = await page.evaluate(() => (window.__opsSent || []).map(([type, body]) => {
    const events = JSON.parse(body.json).events || [];
    return `${body.id}:${events.map((e) => e.action + (e.payload.update_type ? `/${e.payload.update_type}` : '')).join(',')}`;
  }));
  console.log('  ops sent:', opsSent.join(' | '));
  check('browser lands on the new page', /^\/object\//.test(url), url);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.screenshot({ path: path.join(SHOTS, 'manage-created-page-1280.png'), fullPage: true });
  await page.goto(`${BASE}/business/manage/offers/${offerId}`, { waitUntil: 'networkidle', timeout: 180_000 });
  check('Manage now links the page', await page.getByRole('link', { name: /open.*page|offer page/i }).first().isVisible().catch(() => false));
  await page.screenshot({ path: path.join(SHOTS, 'manage-after-1280.png') });
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  const only = process.argv[2];
  if (!only || only === 'market') await market(browser);
  if (!only || only === 'page') await offerPage(browser);
  if (!only || only === 'create') await createPage(browser);
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed; screenshots in ${SHOTS}`);
  process.exit(failed.length > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
