---
id: web-pages-user-profile-routes-social-graph
title: User profile social graph
description: "Followers, following accounts, and following-objects lists under `/@:name`."
type: spec
status: active
scope: web
tags: [web, page, user-profile, social]
updated_at: 2026-12-16
related:
  - docs/apps/web/spec/overview.md
  - docs/apps/web/spec/pages/user-profile/profile-shell.md
  - docs/apps/web/spec/user-follow.md
---

# User profile — social graph

**Back:** [profile shell](../profile-shell.md) · [web overview](../../../overview.md) · **Related:** [user-follow.md](../../../user-follow.md)

## Purpose

Followers, following accounts, and following-objects lists under `/@:name`.

## Routes

| Public URL | App Router file | List kind |
|------------|-----------------|-----------|
| `/@:name/followers` | `(main)/followers/page.tsx` | `followers` |
| `/@:name/following` | `(main)/following/page.tsx` | `following` |
| `/@:name/following-objects` | `(main)/following-objects/page.tsx` | `following-objects` |

Shared UI: `UserSocialAccountList` from `@/modules/user-social`.

## Query params

| Param | Values | Effect |
|-------|--------|--------|
| `sort` | `latest` (default), `oldest`, `weight` | Subscription sort — parsed by `parseSubscriptionSortParam` |

## Module layout

| Piece | Location |
|-------|----------|
| Page queries | `getUserFollowersPageQuery`, `getUserFollowingPageQuery`, `getUserFollowingObjectsPageQuery` |
| Load-more actions | `user-profile-social.actions.ts` |
| Broadcast refresh | `revalidateUserSocialAfterBroadcast` (profile owner, viewer, target) after Hive follow / ODL `object_follow`; `revalidateObjectAfterBroadcast` for object rows |
| Follow UI in rows | [user-follow.md](../../../user-follow.md) |

## Behavior

- Initial page: RSC fetch with `USER_SOCIAL_PAGE_SIZE`, viewer username (`X-Viewer`) for follow state. Row buttons always show the **viewer's** follow state, never the profile owner's; guests see **Follow** → login modal.
- Client lists (`UserSocialAccountList`, `UserSocialObjectsList`): `useSyncedPaginatedList` + `useInfiniteScroll` (sentinel + `sr-only` keyboard button, no visible Load more); `key={sort}` on sort change.
- Following-objects: a page that adds no new rows ends pagination; a failed page pauses auto-loading and shows a visible **Load more** button as the retry.
- Hero counts: `(profile)/layout.tsx` loads following-objects total for badge sync.

## Verification

| Command | Purpose |
|---------|---------|
| `pnpm nx test web --testPathPatterns=user-social` | DTO parsing, following-objects infinite scroll |
| Manual | Follow/unfollow from list; counts refresh after trx confirmation; on another user's lists rows show your own state |

## Related code paths

| Path | Role |
|------|------|
| `apps/web/src/app/(app)/user-profile/[name]/(profile)/(main)/followers/page.tsx` | Followers route |
| `apps/web/src/modules/user-social/presentation/components/user-social-account-list.tsx` | Shared list component |
| `apps/web/src/modules/user-social/presentation/components/user-social-objects-list.tsx` | Following-objects list |
