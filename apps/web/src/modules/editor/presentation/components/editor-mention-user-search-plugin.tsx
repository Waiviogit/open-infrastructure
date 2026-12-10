'use client';

import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  type MenuTextMatch,
} from '@lexical/react/LexicalTypeaheadMenuPlugin';
import { $createTextNode, $getSelection, $isRangeSelection, type TextNode } from 'lexical';
import { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { useI18n } from '@/i18n/providers/i18n-provider';
import type { SearchUserResult } from '@/modules/app-header/domain/search-response.schema';
import { fetchUserSearchResults } from '@/modules/app-header/infrastructure/search.client';
import { UserAvatar } from '@/shared/presentation';

import {
  matchMentionUserQuery,
  MENTION_USER_SEARCH_DEBOUNCE_MS,
  MENTION_USER_SEARCH_MIN_LENGTH,
  mentionText,
} from '../../application/mention-user-search';
import {
  $isSelectionInCodeBlock,
  EditorTypeaheadMenuSurface,
  useDebouncedSearch,
} from './editor-typeahead-menu';

const AVATAR_SIZE_PX = 28;

class MentionUserOption extends MenuOption {
  readonly user: SearchUserResult;

  constructor(user: SearchUserResult) {
    super(`user:${user.name}`);
    this.user = user;
  }
}

async function searchUsers(q: string, signal: AbortSignal): Promise<SearchUserResult[]> {
  return (await fetchUserSearchResults(q.toLowerCase(), { signal })) ?? [];
}

/**
 * `@` in any editor: Hive account search at the caret. Picking a user replaces `@query`
 * with a plain `@account ` mention (keeping the typed text's formatting).
 */
export function EditorMentionUserSearchPlugin() {
  const [editor] = useLexicalComposerContext();
  const { t } = useI18n();
  const [query, setQuery] = useState<string | null>(null);

  const users = useDebouncedSearch(
    query,
    MENTION_USER_SEARCH_MIN_LENGTH,
    MENTION_USER_SEARCH_DEBOUNCE_MS,
    searchUsers,
  );

  const options = useMemo(
    () => users.results.map((user) => new MentionUserOption(user)),
    [users.results],
  );

  const triggerFn = useCallback(
    (text: string): MenuTextMatch | null =>
      $isSelectionInCodeBlock() ? null : matchMentionUserQuery(text),
    [],
  );

  const onSelectOption = useCallback(
    (option: MentionUserOption, nodeToReplace: TextNode | null, closeMenu: () => void) => {
      closeMenu();
      editor.update(() => {
        const text = mentionText(option.user.name);
        if (!nodeToReplace) {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            selection.insertText(text);
          }
          return;
        }
        const mention = $createTextNode(text);
        mention.setFormat(nodeToReplace.getFormat());
        mention.setStyle(nodeToReplace.getStyle());
        nodeToReplace.replace(mention);
        mention.select(text.length, text.length);
      });
    },
    [editor],
  );

  const trimmedQuery = query?.trim() ?? '';
  const statusText =
    trimmedQuery.length < MENTION_USER_SEARCH_MIN_LENGTH
      ? t('editor_mention_search_hint')
      : users.loading
        ? t('editor_hash_search_loading')
        : t('editor_hash_search_empty');

  return (
    <LexicalTypeaheadMenuPlugin<MentionUserOption>
      onQueryChange={setQuery}
      onSelectOption={onSelectOption}
      triggerFn={triggerFn}
      options={options}
      menuRenderFn={(anchorElementRef, { selectedIndex, selectOptionAndCleanUp, setHighlightedIndex }) => {
        const anchor = anchorElementRef.current;
        if (!anchor) {
          return null;
        }
        return createPortal(
          <EditorTypeaheadMenuSurface anchor={anchor} query={query ?? ''}>
            {options.length === 0 ? (
              <p className="px-3 py-2 text-body-sm text-muted" role="status">
                {statusText}
              </p>
            ) : (
              <ul role="listbox" aria-label={t('editor_mention_search_label')}>
                <li role="presentation">
                  <p className="px-3 pb-1 pt-2 text-caption font-label text-muted">
                    {t('editor_mention_search_users')}
                  </p>
                </li>
                {options.map((option, index) => (
                  <li key={option.key} role="presentation">
                    <div
                      ref={(el) => option.setRefElement(el)}
                      role="option"
                      aria-selected={selectedIndex === index}
                      tabIndex={-1}
                      className={[
                        'flex cursor-pointer items-center gap-2 px-3 py-2 text-start',
                        selectedIndex === index ? 'bg-ghost-surface' : '',
                      ].join(' ')}
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectOptionAndCleanUp(option)}
                    >
                      <UserAvatar
                        username={option.user.name}
                        avatarUrl={option.user.profile_image}
                        size={AVATAR_SIZE_PX}
                      />
                      <span className="min-w-0 flex-1 truncate font-weight-label text-fg">
                        {option.user.name}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </EditorTypeaheadMenuSurface>,
          anchor,
        );
      }}
    />
  );
}
