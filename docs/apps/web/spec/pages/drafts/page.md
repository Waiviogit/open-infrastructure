---
id: web-pages-drafts
title: Editor drafts
description: "- **query-api** (`/query/v1/users/:author/drafts`): list, create, patch, single delete, and **`POST .../drafts/bulk-delete`** with `{ draftIds: string[] }`. See user-post-drafts-endpoint.md. - **Web** calls the API from **server actions** in `apps/web/src/modules/editor/infrastructure/drafts.actions.ts` using the httpOnly access cookie as `Authorization: Bearer`. - **Initial draft load** (SSR): `fetchUserPostDraftForEditor` in `fetch-user-post-draft.server.ts` returns `draftId`, `title`, `body`…"
tags: [web, page, editor, drafts]
related:
  - docs/apps/web/spec/pages/editor/page.md
type: spec
status: active
scope: web
updated_at: 2026-06-10
---

# Editor drafts sidebar and autosave

**Back:** [overview](overview.md)

## Routes

| Path | Description |
|------|-------------|
| `/editor` | Compose post; optional query `?draftId=` or `?permlink=` (and legacy `?author=` must match session user). |
| `/drafts` | List all drafts with selection and bulk delete. |

## Data flow

- **query-api** (`/query/v1/users/:author/drafts`): list, create, patch, single delete, and **`POST .../drafts/bulk-delete`** with `{ draftIds: string[] }`. See [user-post-drafts-endpoint.md](../../query-api/spec/user-post-drafts-endpoint.md).
- **Web** calls the API from **server actions** in `apps/web/src/modules/editor/infrastructure/drafts.actions.ts` using the httpOnly access cookie as `Authorization: Bearer`.
- **Initial draft load** (SSR): `fetchUserPostDraftForEditor` in `fetch-user-post-draft.server.ts` returns `draftId`, `title`, `body`, `jsonMetadata`, `beneficiaries`, `permlink`, `lastUpdated` when opening by `draftId` or `permlink`.
- **Sidebar “Last drafts”**: first paint uses `fetchUserDraftListServer` with `limit: EDITOR_SIDEBAR_DRAFTS_LIMIT` (5) on the editor page; after each successful save the editor puts the saved draft at the top locally (no `router.refresh()`).

## Hydration

- Sidebar and drafts list use **`HydrationSafeRelativeTime`** so “time ago” strings are not computed during SSR (avoids server/client clock skew). Navigational **`Link`**s use **`suppressHydrationWarning`** where browser extensions may alter `<a>` attributes.

## Autosave

- **Debounce:** 1.5 seconds after the last change to title, body, **tags**, **reward mode**, **beneficiaries**, or **linked objects**. Post editor body is **Lexical JSON** (`editorState.toJSON()` stringified). Legacy drafts that are plain text still load via paragraph seeding.
- **`jsonMetadata`:** PATCH replaces the whole JSON object on the server; the client merges `objects`, `tags`, and `_editorRewardMode` (editor-only; stripped before chain publish).
- **`beneficiaries`:** separate draft column `[{ account, weight }]` (Hive basis points); default row from `POST_EDITOR_DEFAULT_BENEFICIARY_*` env when starting a new post (see `getPostEditorDefaultBeneficiary`). The author is never their own beneficiary: `parseBeneficiariesFromDraft` drops the default and any stored row naming the author (the `waivio` account writing a post starts with none).
- **Never blocked by publish checks:** invalid beneficiaries or linked-object percents block **Publish** (dock status, panel errors), not autosave — the draft keeps whatever the author wrote.
- **Create vs patch:** If there is no `draftId`, the first save that has a non-empty title, body **content** (`hasLexicalDraftBodyContent` — an empty Lexical paragraph does not count), or at least one linked object runs **POST** create (`hasDraftWorthSaving`; new-post defaults — the `waivio` tag, the default beneficiary — never create a draft on their own, so opening and leaving the editor leaves nothing behind), then the URL becomes `?draftId=…` through `window.history.replaceState(null, …)` (router-synced, no server render), so the editor is not remounted and text typed while the save ran stays. Otherwise **PATCH** with `draftId`.
- **One save at a time:** saves are queued; each one reads the latest state, so a slow create is never followed by a second create.
- **Flush:** On `pagehide`, `visibilitychange` to `hidden`, and component unmount, pending debounced work is cancelled and a final save runs if content differs from the last persisted snapshot. On a reload or a closed tab the browser cancels that request, which is why the local copy below exists.
- **Local copy (reload-safe):** every change not yet on the server is written synchronously to `localStorage` (`editor:draft-backup:<user>:<slot>`; slot `new`, `draft:<id>` or `edit:<permlink>`), again on `pagehide`, and dropped once the server holds the same content. On open, the editor restores the copy and saves it at once when the server draft has not changed since the copy was made (`baseUpdatedAt` ≥ the draft's `lastUpdated`; both server times, so the device clock never decides); a newer server draft (another device) wins and the copy is dropped. Copies older than 30 days are pruned. Code: [`editor-draft-backup.storage.ts`](../../../../../../apps/web/src/modules/editor/infrastructure/editor-draft-backup.storage.ts), [`editor-draft-autosave.ts`](../../../../../../apps/web/src/modules/editor/application/editor-draft-autosave.ts).
- **Publish:** `useEditorPostPublish` flushes autosave, then broadcasts **`comment`** + **`comment_options`** (reward + beneficiaries); on success **`deleteUserDraftAction`** for the current `draftId`, the local copy is dropped, and redirect to `/@username` (author blog feed).

## `/drafts` page

- Loads pages of 20 drafts with cursor pagination (“Load more”).
- Master checkbox + per-row checkboxes; **Delete selected** and per-row **Delete** use `bulk-delete` (same API for a single id).
