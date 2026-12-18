import { isHiveAccountName } from '@opden-data-layer/common';
import { OBJECT_PATH_BODY_RE } from '../post-objects/comment-post-object-candidates';
import { parseJsonMetadata } from './json-metadata.util';

const HASHTAG_BODY_RE = /#([\w-]+)/g;
const MENTION_RE = /@([\w.-]+)/g;
/** Sentence punctuation after a mention (`@bob.`, `@bob-`); a Hive name never ends with `.` or `-`. */
const MENTION_TRAILING_RE = /[.-]+$/;
/** A link ends at whitespace or at a character that closes it in Markdown or HTML. */
const URL_RE = /https?:\/\/[^\s<>"'`[\]]+/g;
const URL_WITH_HOST_RE = /^https?:\/\/[^/]/;
const URL_TRAILING_PUNCTUATION = new Set(['.', ',', ';', ':', '!', '?', '*']);

/**
 * Longest link kept, in UTF-8 bytes. Links are stored in `post_links`, whose btree keys
 * (author, permlink, url) must stay under the Postgres index row limit of 2704 bytes.
 * Longer links (e.g. a share URL carrying kilobytes of state in its fragment) are dropped.
 */
export const MAX_LINK_BYTES = 2048;

const utf8Encoder = new TextEncoder();

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

export function extractHashtags(body: string): string[] {
  if (!body) {
    return [];
  }
  const out: string[] = [];
  let m: RegExpExecArray | null;
  const bodyRe = new RegExp(HASHTAG_BODY_RE);
  while ((m = bodyRe.exec(body)) !== null) {
    const tag = m[1];
    if (tag) {
      out.push(tag);
    }
  }
  const slugRe = new RegExp(OBJECT_PATH_BODY_RE);
  while ((m = slugRe.exec(body)) !== null) {
    if (m[1]) {
      out.push(m[1]);
    }
  }
  return uniqueStrings(out);
}

export function extractHashtagsFromMetadata(jsonMetadata: string): string[] {
  const meta = parseJsonMetadata(jsonMetadata);
  const tags = meta?.['tags'];
  if (!Array.isArray(tags)) {
    return [];
  }
  const list = tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0);
  return uniqueStrings(list);
}

/**
 * Hive accounts mentioned with `@name`, lowercased (Hive names are lowercase) and without trailing
 * punctuation. Candidates that are not valid Hive account names are skipped.
 */
export function extractMentions(body: string): string[] {
  if (!body) {
    return [];
  }
  const out: string[] = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(MENTION_RE);
  while ((m = re.exec(body)) !== null) {
    const name = m[1]?.toLowerCase().replace(MENTION_TRAILING_RE, '');
    if (name && isHiveAccountName(name)) {
      out.push(name);
    }
  }
  return uniqueStrings(out);
}

function countChar(value: string, char: string): number {
  let count = 0;
  for (const c of value) {
    if (c === char) {
      count++;
    }
  }
  return count;
}

/**
 * Drops sentence punctuation and the `)` that closes a Markdown link from the end of a link,
 * keeping balanced parentheses that belong to the URL (e.g. `/wiki/Foo_(bar)`).
 */
function trimLinkEnd(candidate: string): string {
  let url = candidate;
  let unbalancedClosing = countChar(url, ')') - countChar(url, '(');
  for (;;) {
    const last = url[url.length - 1];
    if (last !== undefined && URL_TRAILING_PUNCTUATION.has(last)) {
      url = url.slice(0, -1);
      continue;
    }
    if (last === ')' && unbalancedClosing > 0) {
      url = url.slice(0, -1);
      unbalancedClosing--;
      continue;
    }
    return url;
  }
}

export function extractLinks(body: string): string[] {
  if (!body) {
    return [];
  }
  const candidates = body.match(URL_RE);
  if (!candidates) {
    return [];
  }
  const links = candidates
    .map(trimLinkEnd)
    .filter(
      (url) =>
        URL_WITH_HOST_RE.test(url) &&
        utf8Encoder.encode(url).length <= MAX_LINK_BYTES,
    );
  return uniqueStrings(links);
}

export function extractImages(jsonMetadata: string): string[] {
  const meta = parseJsonMetadata(jsonMetadata);
  if (!meta) {
    return [];
  }
  const image = meta['image'];
  if (Array.isArray(image)) {
    return uniqueStrings(image.filter((i): i is string => typeof i === 'string'));
  }
  if (typeof image === 'string' && image) {
    return [image];
  }
  return [];
}

export function detectBulkMessage(jsonMetadata: string): boolean {
  const meta = parseJsonMetadata(jsonMetadata);
  return Boolean(meta && meta['bulkMessage']);
}

/**
 * Tickers like $HIVE when symbol appears in `symbolList`.
 */
export function extractCryptoTickers(
  text: string,
  symbolList: readonly string[],
): string[] {
  if (!text || symbolList.length === 0) {
    return [];
  }
  const seen = new Set<string>();
  const upperSymbols = symbolList.map((s) => s.toUpperCase());
  for (const sym of upperSymbols) {
    const re = new RegExp(`\\$${escapeRegex(sym)}\\b`, 'g');
    if (re.test(text)) {
      seen.add(sym);
    }
  }
  return [...seen];
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
