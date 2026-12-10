import { HIVE_ACCOUNT_NAME_MAX_LENGTH } from '@opden-data-layer/common';

import type { HashQueryMatch } from './hash-object-search';

/** User search starts at this many characters (same as the other user pickers). */
export const MENTION_USER_SEARCH_MIN_LENGTH = 2;

export const MENTION_USER_SEARCH_DEBOUNCE_MS = 300;

/**
 * `@` must start the text or follow whitespace / `(` (so emails like `me@site.com` do not
 * open the menu). The query follows the Hive account grammar characters only, so a space or
 * punctuation closes the menu, and stops at the longest possible account name.
 */
const MENTION_QUERY_REGEX = new RegExp(
  `(^|\\s|\\()(@([a-zA-Z0-9.-]{0,${HIVE_ACCOUNT_NAME_MAX_LENGTH}}))$`,
);

/** Lexical typeahead trigger: text before the caret → `@query` match or `null`. */
export function matchMentionUserQuery(textBeforeCaret: string): HashQueryMatch | null {
  const match = MENTION_QUERY_REGEX.exec(textBeforeCaret);
  if (!match) {
    return null;
  }
  const leading = match[1] ?? '';
  return {
    leadOffset: match.index + leading.length,
    matchingString: match[3] ?? '',
    replaceableString: match[2] ?? '',
  };
}

/**
 * Text that replaces `@query`: a plain `@account` mention followed by a space. Hive
 * frontends (and our renderer, `linkifyHiveMentions`) turn it into a profile link, and
 * the indexer finds mentions in the plain body text.
 */
export function mentionText(accountName: string): string {
  return `@${accountName} `;
}
