---
id: web-content-moderation
title: Content moderation (hide post, mute account)
description: "Hide" and "Mute" in the post and comment menus, the profile Mute button, and the two settings tabs that undo them.
type: spec
status: active
scope: web
tags: [web, moderation, feed, tools]
updated_at: 2026-12-15
related:
  - docs/spec/content-moderation.md
  - docs/apps/query-api/spec/user-moderation-lists.md
  - docs/apps/web/spec/components/story-overflow-menu.md
---

# Content moderation in the web app

**Back:** [web overview](overview.md) · Rules and storage: [content-moderation.md](../../../spec/content-moderation.md)

Every signed-in account can hide a post or comment and mute an account. The action hides the content
for that account; when the account is a governance moderator, query-api hides it for everyone.

## Where the actions are

| Surface | Action | Component |
| ------- | ------ | --------- |
| Feed card ⋯ menu (not the author) | **Hide post** / **Hide comment**, **Mute @author** | `StoryOverflowMenu` in `Story` |
| Post page and post modal ⋯ menu | Same | `StoryOverflowMenu` in `BlogPostScreen` |
| Comment row (signed in, not the author) | **Hide comment**, **Mute @author** | `StoryOverflowMenu` with `compact` in `StoryCommentRow` |
| Profile hero (signed in, not the owner) | **Mute** / **Unmute** | `UserHeader` via `UserProfileHeroClient` |
| Settings tab `/hidden-posts` | **Unhide** | `HiddenPostsPageClient` |
| Settings tab `/muted-users` | **Unmute** | `MutedUsersPageClient` |

- Hide is broadcast at once. Mute first asks for confirmation (`MuteAccountConfirmModal`).
- A guest who picks a menu item gets the Sign in modal.
- The author's own menu has no Hide or Mute.

## Flow of one action

`useModerationBroadcast` (`modules/moderation/presentation/hooks/`):

1. Builds one `custom_json` (`buildModerationOperation`): OSL `post_hide` for hide / unhide, Hive
   `follow` with `ignore` for mute, with an empty `what` for unmute.
2. Sends it through the wallet facade. A rejected broadcast shows an inline error (`role="alert"`)
   and changes nothing.
3. Records the action in the **moderation session store** — the content disappears at once.
4. Waits for the indexer confirmation (or its timeout), then resets caches
   (`revalidateModerationAfterBroadcast`) and refreshes the route.

## Moderation session store

`moderationSessionStore` keeps what the viewer hid and muted since the page loaded. It is one
in-memory store for the whole page, read with `useModerationSession(viewer)`:

- `FeedList` and `FeedPostGrid` leave out hidden posts and every post of a muted author, in every feed.
- `StoryCommentRow` renders nothing for a hidden comment or a muted author, replies included.
- `BlogPostScreen` (page and modal) shows `ContentHiddenNotice` with a link to the settings tab. A hide
  made in the post modal also removes the card from the feed under it.

The store only bridges the time until the server data is refreshed; after a reload query-api filters
the content itself. It is tied to the account that acted and is empty for another viewer.

## Direct links and profiles

- A post that is blocked for the viewer is a query-api `404`, so the post page renders `notFound()`.
- Profile tabs Posts, Threads and Comments show a notice instead of the feed when the profile has
  `muted_by_viewer` (with a link to `/muted-users`) or `muted_by_governance`.

## Settings tabs

`/hidden-posts` and `/muted-users` live in the tools shell (**Personal** sidebar, before
**Settings**). Both need a session (`signed-in-routes.ts`), are closed to robots, read their first
page on the server inside `<Suspense>` with a `TitledListSkeleton` fallback, and load further pages on
scroll (`loadMoreHiddenPostsAction`, `loadMoreMutedAccountsAction`). A row disappears after its
Unhide / Unmute broadcast.

A hidden post is not linked from its row: the post page is a `404` for the account that hid it.

## Cache tags

| Tag | Read | Reset after |
| --- | ---- | ----------- |
| `post(author, permlink)` | Single post | Hide / unhide of that post |
| `postAuthor(author)` | Every single post of the author | Mute / unmute of the author |
| `userHiddenPosts(name)`, `userMuted(name)` | Settings tabs | Any action of `name` |

The action also resets the actor's home and mentions feeds and the target author's blog, threads,
comments and profile caches. Feeds of other viewers are left to refresh (60 seconds, then one more
stale response while the entry refreshes — [caching.md](caching.md)): a personal action must not drop
everyone's cache. The `post` and `postAuthor` tags are shared by all viewers, so a direct link stops
opening for everyone once the action is confirmed.

## Code

| Area | Location |
| ---- | -------- |
| Module | `apps/web/src/modules/moderation/` (`index.ts`, `server.ts`) |
| Session rules | `domain/moderation-session.ts` |
| Hooks | `presentation/hooks/use-moderation-broadcast.ts`, `use-content-moderation.ts`, `use-moderation-session.ts` |
| Settings routes | `apps/web/src/app/(app)/(hub)/(tools-shell)/hidden-posts/`, `muted-users/` |
| Cache reset | `revalidateModerationAfterBroadcast` in `shared/infrastructure/query/revalidate-after-broadcast.server.ts` |
| i18n keys | `feed_story_menu_hide*`, `feed_story_menu_mute_account`, `moderation_*`, `hidden_posts*`, `muted_users*`, `mute`, `unmute`, `unhide`, `profile_muted_by_governance` |

## Verification

`pnpm nx test web --testPathPatterns=moderation` and
`pnpm nx test web --testPathPatterns=story-overflow-menu`.
