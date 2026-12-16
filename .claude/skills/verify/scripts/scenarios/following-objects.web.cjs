'use strict';
/**
 * Profile following-objects list: scrolling to the end loads the next page, no visible Load more.
 * Prereqs: test DB + query-api + `next dev -p 3991` (SKILL.md §1–4), then `following-objects.scenario.ts seed`.
 */
const path = require('path');
const os = require('os');

const { launch, openAs } = require('../web-session.cjs');

const ACCOUNT = 'vfol-alice';
const LIST = `section[aria-labelledby="social-objects-${ACCOUNT}"]`;
const ROWS = `${LIST} ul > li`;
const PAGE_SIZE = 20;
const TOTAL = 45;
const UI_TIMEOUT_MS = 60_000;
const SHOTS = process.env.SHOTS_DIR ?? os.tmpdir();
let failures = 0;

function check(label, ok, detail = '') {
  if (!ok) failures += 1;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}

async function scrollToEnd(page) {
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
}

async function waitForRows(page, count) {
  await page.waitForFunction(
    ([selector, expected]) => document.querySelectorAll(selector).length === expected,
    [ROWS, count],
    { timeout: UI_TIMEOUT_MS },
  );
}

(async () => {
  const browser = await launch();
  try {
    const { page } = await openAs(browser, ACCOUNT, `/@${ACCOUNT}/following-objects`, { hydrate: `${LIST} button` });
    let loadMorePosts = 0;
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.headers()['next-action']) loadMorePosts += 1;
    });

    check('first page', (await page.locator(ROWS).count()) === PAGE_SIZE, `${await page.locator(ROWS).count()} rows`);
    const loadMore = page.getByRole('button', { name: 'Load more', exact: true });
    check('load-more button is in the page', (await loadMore.count()) === 1);
    check('load-more button is not visible (sr-only)', (await loadMore.getAttribute('class')) === 'sr-only');
    check('no request before scrolling', loadMorePosts === 0, `${loadMorePosts} action POSTs`);
    await page.screenshot({ path: path.join(SHOTS, 'following-objects-1-first-page.png') });

    await scrollToEnd(page);
    await waitForRows(page, PAGE_SIZE * 2);
    check('second page after scrolling to the end', true, `${PAGE_SIZE * 2} rows, ${loadMorePosts} action POSTs`);

    await scrollToEnd(page);
    await waitForRows(page, TOTAL);
    check('last page after scrolling to the end', true, `${TOTAL} rows, ${loadMorePosts} action POSTs`);

    await scrollToEnd(page);
    await page.waitForTimeout(3000);
    const ids = await page.locator(`${ROWS} a[href^="/object/"]`).evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    check('list ends', (await loadMore.count()) === 0 && (await page.locator(ROWS).count()) === TOTAL);
    check('no repeated objects', new Set(ids).size === TOTAL, `${new Set(ids).size} distinct objects`);
    check('one request per page', loadMorePosts === 2, `${loadMorePosts} action POSTs`);
    await page.screenshot({ path: path.join(SHOTS, 'following-objects-2-end.png') });
  } finally {
    await browser.close();
  }
  console.log(failures === 0 ? 'OK' : `FAILED: ${failures}`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
