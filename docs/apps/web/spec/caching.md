---
id: web-caching
title: web — caching and instant navigation (Cache Components)
description: cacheComponents in apps/web — how query-api reads are cached, how routes get an instant shell, and how routes are adopted.
type: spec
status: active
scope: web
tags: [web, caching, cache-components, prefetch, navigation]
updated_at: 2026-11-09
related:
  - apps/web/AGENTS.md
  - docs/apps/web/spec/scroll-restoration.md
  - docs/apps/web/spec/routing-proxy.md
---

# web — caching and instant navigation

**Back:** [web overview](overview.md) · **Rules:** [`apps/web/AGENTS.md` → Caching](../../../../apps/web/AGENTS.md)

`apps/web/next.config.js` sets `cacheComponents: true`. Request-time data streams behind
`<Suspense>`; caching is explicit (`'use cache'`). Framework docs: `node_modules/next/dist/docs/01-app/02-guides/migrating-to-cache-components.md`, `instant-navigation.md`.

## query-api reads

`modules/user-profile/infrastructure/clients/query-api.client.ts` is the single caching point;
callers did not change.

| Call | Behaviour |
|------|-----------|
| `queryApiFetch` / `queryApiFetchOutcome` (default) | `'use cache'` function `cachedQueryApiRequest`: key = URL, method, normalized headers (lower-case, sorted), string body. `cacheLife({ stale: 30, revalidate: 60, expire: 3600 })` — stale-while-revalidate like the former fetch Data Cache. `cacheTags` → `cacheTag`. |
| `next: { revalidate: N }` (sitemap only) | Same, with `revalidate: N`. |
| Failure (network, non-OK, bad JSON) | Cached for ≤ 2 s (`revalidate: 1, expire: 2`), so outages are not pinned. |
| `QUERY_API_LIVE_INIT`, `queryApiFetchLive`, non-string body | Plain `fetch`, no cache. |
| `forwardClientIp: true` | `headers()` read outside the cache; `X-Forwarded-For` joins the request (and the key). |

Viewer (`X-Viewer`), locale (`Accept-Language`) and POST bodies are already in the request, so
per-viewer data never crosses users. Invalidation is unchanged: `updateTag(queryApiCacheTags…)` in
`shared/infrastructure/query/revalidate-after-broadcast.server.ts` expires `cacheTag` entries.

Storage: `'use cache'` lives in the server instance's memory (the old fetch Data Cache was on disk
under `.next/cache`). With several web instances each keeps its own copy; add `cacheHandlers` if
that matters.

## Instant navigation

A client navigation re-renders only below the layout both routes share. Next prefetches each
segment's **static shell** (production only) and paints it on click; whatever reads request data
streams in behind `<Suspense>`. Two conditions, both required:

1. **The route has a shell.** A layout or page that awaits `params`, cookies or data at its top has
   none, so the click waits for the server. `await params` counts: without `generateStaticParams`
   it suspends, so forward the promise into a `<Suspense>` child (parallel-route slot pages too). The boundary must sit inside the segment that changes:
   a `loading.tsx` of a segment shared by both routes (e.g. `feed/loading.tsx` for feed tabs) does
   not trigger.
2. **The link prefetches it.** `prefetch={false}` (our `OptimisticNavLink` default) or
   hover-only prefetch means the shell is fetched on click — one round trip (two requests do not
   finish between hover and click at real latency).
   `OptimisticNavLink prefetchShell` prefetches the shell while the link is visible; use it for
   small fixed menus.

| Entry | Shell painted on click | Where | Link |
|-------|------------------------|-------|------|
| `/@name` (profile) | profile skeleton; **hero** (avatar, name, cover, tabs) when the link was intent-prefetched | `user-profile/[name]/layout.tsx` — existence on the profile head (`ValidatedProfile`) inside `<Suspense fallback={<UserProfileNameLoading/>}>`; `(profile)/layout.tsx` renders `ProfileHeadShell` as the fallback of the full profile ([data loading](pages/user-profile/data-loading.md#when-data-loads)) | `ProfilePageLink` (story and comment authors, social lists, discover users, object rails) and header search user rows: default prefetch while visible, `prefetch={true}` on intent |
| `/`, `/feed/{threads,activity,updates}` | `<main>` + feed skeleton; rail skeleton in the `@filters` slot | each page renders `<Suspense fallback={<FeedPostsLoadingSkeleton/>}>` around the session + `searchParams` + data read; the rail streams in its own `<Suspense>` | `HomeFeedTabNav` → `OptimisticNavLink prefetchShell`; rail filters → `OptimisticNavLink method="replace"` |
| `/object/:id` | object skeleton; **hero** (name, avatar, cover) when the link was intent-prefetched | `object/loading.tsx` sits above the `[object-id]` layout; the layout awaits only the cached object head and renders `ObjectHeadShell` as the fallback of the full page ([data loading](pages/object/data-loading.md)) | `ObjectPageLink` and header search rows: default prefetch while visible (one `/_tree` per distinct object, shared shell segment); `prefetch={true}` on hover / focus / touch (search: the pointed-at row) |
| `/@name/<tab>` (profile tabs) | center skeleton overlay, then the tab's `loading.tsx` | `UserProfileMainContentPendingShell` overlays `ProfileMainPendingSkeleton` while the link is pending; `(profile)` and `(main)` layouts stream their viewer/account reads behind `<Suspense>`; `@leftSidebar` slot pages await `params` inside `<Suspense>` (rail skeleton fallback) | `UserProfileNavLink`, no prefetch needed (the overlay is client-side) |
| `/@name/<permlink>` (soft nav → `@modal` intercept) | post modal skeleton | `@modal/(...)user-profile/[name]/post/[permlink]/page.tsx` renders the post inside `<Suspense fallback={<ModalLoadingSkeleton/>}>` (`@modal/loading.tsx` sits in the slot shared with `default`, so it does not trigger) | post links (default prefetch) |
| `/object/:id/<tab>` (tab buttons) | center skeleton overlay, then the tab chrome | `ObjectPageShellClient` overlays `ObjectPageCenterSkeleton` while `navigateInstant` is pending; `page.tsx` renders its body inside `<Suspense fallback={<ObjectDetailLoading/>}>` so the tab chrome streams before its data | buttons, no prefetch needed (the overlay is client-side) |
| `/discover`, `/business/offers` (header section tabs) | discover / business skeleton | `discover/loading.tsx`, `business/loading.tsx` (the section segment changes); bare `/discover` → `?type=` is a 307 in `proxy.ts` | `AppSectionNav` → `OptimisticNavLink prefetchShell` |
| `/business/offers` ↔ `/business/requests` | business skeleton (`BusinessPageSkeleton`) | each page renders its body inside `<Suspense fallback={<BusinessPageSkeleton/>}>` (`business/loading.tsx` is shared by both) | catalog rail `OptimisticNavLink prefetchShell` |
| `/business/*` signed-in pages (manage tabs, relationships, arbitration, details, drafts) | business skeleton (`BusinessPageSkeleton`); the Market tab band in the hub layout stays mounted | a `loading.tsx` in each page's own segment (`manage/offers/{drafts,published,retired}/`, `contracts/[contractId]/`, …) — the shared `manage/{offers,requests}` segment does not change on tab switches | Market tab band and rail `OptimisticNavLink prefetchShell`; row `<Link>`s (default prefetch) |
| `/drafts`, `/notifications/settings` (tools) | tools / settings skeleton | `drafts/loading.tsx`, `notifications/settings/loading.tsx` | `ToolsLayoutNav` links |
| `/api-keys` (tools) | title + rows skeleton (`TitledListSkeleton`) | `api-keys/loading.tsx`; the page reads the user, keys and quota inside `<Suspense>` | `ToolsLayoutNav` links |
| `/hidden-posts`, `/muted-users` (tools) | title + rows skeleton (`TitledListSkeleton`) | `loading.tsx` of each route; the page reads the user and the first list page inside `<Suspense>` | `ToolsLayoutNav` links |
| `/settings` (tools) | the page itself | no request reads in the body (title via `useI18n`); `RequestTimeMetadataMarker` marks the locale-dependent `generateMetadata` | `ToolsLayoutNav` links |
| `/editor`, `/object-create` | centered loader | `editor/loading.tsx`, `object-create/loading.tsx` (client-heavy screens) | header Write post `<Link>` |
| `/notifications` | title + rows skeleton (`TitledListSkeleton`) | `notifications/loading.tsx` | — |
| `/offers/:id/versions/:v`, `/requests/:id/versions/:v` | business content skeleton | `loading.tsx` in the `[version]` segment | offer links |
| `/sign-in`, `/has` | the page itself | static card; sign-in sends a signed-in visitor home from behind `<Suspense>` (client redirect — a cookie gate in proxy would lock out an invalid token); `has` uses `RequestTimeMetadataMarker` | — |
| `/instacart/:id` | — (full page load from the Instacart button) | view inside `<Suspense>` after `await params` | — |

Redirects decided by the URL or a cookie run before rendering — `proxy.ts` or `next.config.js`
`redirects()` ([routing-proxy](routing-proxy.md#redirects-before-rendering)) — because `redirect()`
inside `<Suspense>` streams after the shell (HTTP 200 + client redirect). Signed-in routes are gated
there by the session cookie; pages keep their own user check as the fallback.

A static page whose `generateMetadata` reads the locale cookie renders
`<RequestTimeMetadataMarker/>` (`shared/presentation/components/`): without it Cache Components
reports "runtime data in `generateMetadata()`" for an otherwise prerenderable page.

The root layout stays blocking on purpose (`<html>` lang/dir/theme/shell-mode from cookies): it is
shared by every client navigation, so it only affects full page loads.

### Not found

An existence check inside `<Suspense>` runs after the shell is sent: `notFound()` streams the
not-found UI with `noindex` and HTTP 200 (profile, business detail pages such as
`/business/contracts/:id`). Malformed URLs get a real 404 earlier, in `proxy.ts`
(`isProfileAccountSegment` → rewrite to `/_not-found` with status 404).

## Partial Prefetching

`partialPrefetching: true` (`next.config.js`). A link prefetches the route's **App Shell** — the
static shell shared by every URL of that route — plus a small per-URL route tree (`/_tree`); the
shell segment is fetched once and reused, e.g. all object links on a feed share one object shell.
URL-specific data streams after the click.

`prefetch={true}` resolves URL data before the click, at one server invocation per link — decided
per link (see `node_modules/next/dist/docs/01-app/02-guides/optimizing-prefetching.md`). Decisions:

| Link | When `true` | What the per-link prefetch carries | Why |
|------|-------------|-------------------------------------|-----|
| `ObjectPageLink`, `ProfilePageLink` (both `IntentPrefetchLink`), header search object and user rows | intent only (hover, focus, touch; search: the row under the pointer or arrow keys) — otherwise `'auto'` | the object or profile head (hero); the full page sits below `navigation()` (object layout, page and `generateMetadata`; profile `profile-group-full`, `(main)/page` and its `generateMetadata`) | the hero was the 2–3 s wait on slow objects and profiles; each head is one cached, viewer-independent query |

`router.prefetch()` is not used.

Under the flag a prefetch renders the shell at request time, so code reached there must not read
the clock before a request-time access: the JWT check in `createCookieAuthContextProvider`
awaits `connection()` first. A completed shell render rejects its pending `fetch` calls;
`executeQueryApiRequest` passes that to `unstable_rethrow` instead of logging a network error.

## Adoption status

Every route is adopted (9 Nov 2026): no `@next-codemod-ignore Cache Components adoption` marker is
left, and a new page must not add one —

```bash
rg -l "@next-codemod-ignore Cache Components adoption" apps/web/src/app   # expected: empty
```

Deliberate Blocks keep `export const instant = false` with a reason comment:

| Segment | Reason |
|---------|--------|
| `app/layout.tsx` (root) | `<html>` lang/dir/theme/shell-mode from cookies; affects full page loads only |
| `object/[object-id]/layout.tsx` | awaits `params` + locale + the cached object head at its top so an intent prefetch carries the hero; entry shell is `object/loading.tsx` above it. Existence is decided behind the head shell (`notFound()` → not-found UI + `noindex`, HTTP 200 — with Cache Components the status is committed before the check, as it already was) |
| `business/manage/{offers,requests}/new` | creates a draft on GET and answers with a 307 to its editor |

A route counts as adopted when `next build` passes, the dev overlay is clean and
`nav-instant-trace.cjs` (verify skill) shows the skeleton in the first frames after the click.

## Verification

| Command | Purpose |
|---------|---------|
| `pnpm nx test web --testPathPatterns=clients/query-api` | Cache routing, tags, lifetimes, IP in key |
| `pnpm nx run web:verify-production-build` | Build passes with `cacheComponents` |
| `node .claude/skills/verify/scripts/nav-instant-trace.cjs feed/threads 'main a[href="/@alice"]' --skeleton '[aria-label="Loading profile"]'` | Profile skeleton before the round trip |
| `pnpm test:db:up && pnpm nx run web-e2e:e2e-instant` | Production `instant()` suite: shells under the navigation lock ([rig](../../../../apps/web-e2e/instant-nav.rig.md)) |
