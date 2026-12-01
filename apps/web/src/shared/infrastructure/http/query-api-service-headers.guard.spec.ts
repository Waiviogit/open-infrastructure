import fs from 'node:fs';
import path from 'node:path';

/**
 * Every server-side request from web to query-api carries the internal service key
 * (docs/spec/rate-limiting.md). A file that builds query-api URLs itself and forgets
 * the key would silently fall into the anonymous per-IP limit.
 */
const SRC_ROOT = path.join(__dirname, '..', '..', '..');
const QUERY_API_URL_REFERENCE = 'QUERY_API_URL';
const SERVICE_HEADERS_CALL = 'queryApiServiceHeaders(';
/** Declares the variable; does not call query-api. */
const ALLOWLIST = new Set(['config/env.ts']);

function collectSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSourceFiles(fullPath, acc);
      continue;
    }
    if (/\.(ts|tsx)$/.test(entry.name) && !/\.(spec|test)\.(ts|tsx)$/.test(entry.name)) {
      acc.push(fullPath);
    }
  }
  return acc;
}

describe('query-api service headers', () => {
  it('are sent by every file that calls query-api directly', () => {
    const violations = collectSourceFiles(SRC_ROOT)
      .map((file) => ({
        relative: path.relative(SRC_ROOT, file).replace(/\\/g, '/'),
        content: fs.readFileSync(file, 'utf8'),
      }))
      .filter(({ relative }) => !ALLOWLIST.has(relative))
      .filter(({ content }) => content.includes(QUERY_API_URL_REFERENCE))
      .filter(({ content }) => !content.includes(SERVICE_HEADERS_CALL))
      .map(({ relative }) => relative);

    expect(violations).toEqual([]);
  });
});
