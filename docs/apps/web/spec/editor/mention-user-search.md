---
id: web-editor-mention-user-search
title: Editor — `@` user mention search
description: "Typing `@` in any editor opens a Hive account search at the caret; picking a user replaces `@query` with a plain `@account` mention."
type: spec
status: active
scope: web
tags: [web, editor, users, mentions]
updated_at: 2026-12-10
related:
  - docs/apps/web/spec/pages/editor/page.md
  - docs/apps/web/spec/editor/hash-object-search.md
  - docs/apps/web/spec/search.md
---

# Editor — `@` user mention search

**Back:** [Post editor](../pages/editor/page.md) · **Sibling:** [`#` object search](hash-object-search.md)

## Flow

1. Typing `@` at the start of text or after a space / `(` opens a menu at the caret (`EditorMentionUserSearchPlugin`, Lexical `LexicalTypeaheadMenuPlugin`) in **every** editor instance (post, comment, thread, Activity, DM, note, signature) — it needs no signed-in author. `@` inside a word (`me@site.com`) and in code blocks does not open it. The menu uses the same surface as `#` search (`EditorTypeaheadMenuSurface`: placed by viewport room, `MODAL_Z_INDEX_EDITOR_OVERLAY`).
2. The query follows the Hive account characters (`a-z`, digits, `.`, `-`, up to 16); a space or any other character closes the menu (`matchMentionUserQuery`).
3. **Users** section — `/api/search?type=users` (`fetchUserSearchResults`, ≥ 2 chars, 300 ms debounce, query lowercased), each row with the account avatar (`UserAvatar`, URL from query-api) and name. Below 2 chars the menu shows `editor_mention_search_hint`.
4. Picking a user replaces `@query` with plain text `@account ` (trailing space, the typed text's formatting kept). It is not a link node: the body stays a plain Hive mention, which our renderer (`linkifyHiveMentions`) and other Hive frontends link to the profile, and which the indexer reads with `extractMentions` (mention notifications, Mentions feed).

The format toolbar's **Mention** item is still a stub (disabled, "Coming soon").

## Code

| Piece | Path |
|-------|------|
| Plugin + menu | `apps/web/src/modules/editor/presentation/components/editor-mention-user-search-plugin.tsx` |
| Trigger, inserted text | `apps/web/src/modules/editor/application/mention-user-search.ts` |
| Shared menu surface, debounced search, code-block guard | `apps/web/src/modules/editor/presentation/components/editor-typeahead-menu.tsx` |
