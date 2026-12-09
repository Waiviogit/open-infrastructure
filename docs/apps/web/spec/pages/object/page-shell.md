---
id: web-pages-object-page-shell
title: Object page shell
description: "Layout, regions, and browse/edit modes for the object detail route. Tab URLs and nested `?path=` behavior: navigation.md. Per-tab content: routes/."
type: spec
status: active
scope: web
tags: [web, page, object, layout]
updated_at: 2026-06-10
related:
  - docs/apps/web/spec/overview.md
  - docs/apps/web/spec/pages/index.md
  - docs/apps/web/spec/pages/object/data-loading.md
  - docs/apps/web/spec/pages/object/navigation.md
  - docs/apps/web/spec/routing-proxy.md
  - docs/apps/web/spec/object-follow.md
---

# Object page shell (`/object/:id`)

**Back:** [Pages index](../index.md) · [web overview](../../overview.md) · **Related:** [data-loading](data-loading.md), [navigation](navigation.md), [routing-proxy](../../routing-proxy.md)

## Purpose

Layout, regions, and browse/edit modes for the object detail route. Tab URLs and nested `?path=` behavior: [navigation.md](navigation.md). Per-tab content: [routes/](routes/).

## Public URLs

| Pattern | Notes |
|---------|--------|
| `/object/:id` | Default landing — see navigation § default landing |
| `/object/:id/<tab>` | Proxy rewrite → `?tab=<tab>` — [routing-proxy](../../routing-proxy.md) |
| `/object/:id?path=a,b` | Nested catalog stack in center column |

App Router entry: [`layout.tsx`](../../../../../apps/web/src/app/(app)/object/[object-id]/layout.tsx) (object head → `ObjectHeadShell`, then the full page in [`object-page-full-section.server.tsx`](../../../../../apps/web/src/app/(app)/object/[object-id]/object-page-full-section.server.tsx) with [`object-page-shell-client.tsx`](../../../../../apps/web/src/app/(app)/object/[object-id]/object-page-shell-client.tsx)) + [`page.tsx`](../../../../../apps/web/src/app/(app)/object/[object-id]/page.tsx) (tab body). Loading order: [data-loading](data-loading.md#order).

## Layout regions

| Region | Component | Notes |
|--------|-----------|--------|
| Hero | `ObjectHero` | Follow/bell — [object-follow.md](../../object-follow.md); edit toggle; lifecycle status label on type row when not `active`; closed venues link to Updates (`update_type=status`). On mobile, hero action buttons (Follow, bell, Edit, heart) share the avatar row; title and chips sit below. Primary tab row spans the full object shell grid width at `lg+` and is horizontally centered; tabs that do not fit on one line are clipped by CSS (`horizontal-tab-clip-row`); client JS only fills the **More** dropdown and hides More when nothing overflows. |
| Left rail | `ObjectLeftRail` | Menu blocks, product **options** (variant selectors) — [routes/options.md](routes/options.md), **governance** account lists — [routes/governance-left-rail.md](routes/governance-left-rail.md), edit `+` — [routes/edit-mode.md](routes/edit-mode.md); closed venue notice with “Suggest a correction” |
| Center | `ObjectPrimaryContent` | Tab content, nested stack, description |
| Right rail | `ObjectRightSidebar` / `ObjectEditRightRail` | [routes/right-rail.md](routes/right-rail.md) |

Shell grid: [`ObjectViewShell`](../../../../../apps/web/src/modules/object/presentation/components/object-view-shell.tsx) — `shell-object-page-grid` at `lg+`.

## Mobile stacking (below `lg`)

Desktop keeps the three-column grid. On mobile the center column composes a vertical stack based on object type, active tab, edit mode, and `?path=` — see [`object-mobile-layout.ts`](../../../../../apps/web/src/modules/object/domain/object-mobile-layout.ts).

| Condition | Mobile stack |
|-----------|--------------|
| Standard object (`objectTypeHasDetailsTab`) + **Details** landing (clean `/object/:id`, no `?path=`) + **view** | Left-rail **Details** blocks, then up to 5 reviews, then the view-mode right rail (Related / Similar / Add-On / field references / experts / followers, each with Show more when the section has items). Nested menu/description in center is **hidden** on mobile (shown at `lg+` only). |
| Same + **edit** | Left-rail **Details** only (edit `+` / grouped sections). No reviews or right-rail lists; center hidden on mobile. |
| `signed_offer` / `signed_request` + **Details** landing + **view** (`detailsWithCenter`) | Left-rail **Details** blocks, then the center (descriptions, Commitments, sign panel). No reviews or right-rail lists. See [signed offer page](routes/signed-offer-page.md#mobile). |
| Standard + other primary tab or `?path=` drill-down | Center tab content only (unchanged). Right-rail lists stay desktop-only. |
| Special host (`list`, `widget`, `page`, …) + **view** | Center host content only (list / page / widget). Widget embeds are **untrusted on-chain HTML** — rendered only inside sandboxed iframes (`ObjectWidgetContent`; no `allow-same-origin`, no parent `innerHTML`). |
| Special host + **edit** + host landing tab | Center host content (with list edit tools when applicable), then left-rail **Details** below. |

## Browse vs edit mode

| Mode | Right rail | Left rail |
|------|------------|-----------|
| Browse | Related / Similar / Add-On / Followers previews | Read-only blocks |
| Edit (logged-in) | Preview + completeness panels | `+` add update — [routes/edit-mode.md](routes/edit-mode.md) |

Gated by hero Edit toggle + `viewerUsername` from server.

## Module layout

| Module | Role |
|--------|------|
| `@/modules/object` | Page model, presentation, resolve actions |
| `@/modules/object-updates` | Update cards, add-update modal |
| `@/modules/object-create` | Preview/completeness panels in edit mode |
| `@/modules/user-social` | Followers list on tab |
| `@/seo` | `buildObjectMetadata`, JSON-LD inject |

## Route specs

| Segment | Spec |
|---------|------|
| Navigation / tabs / `?path=` | [navigation.md](navigation.md) |
| Social (Posts / Threads / Activity) | [routes/social.md](routes/social.md) |
| Updates | [routes/updates.md](routes/updates.md) |
| Gallery | [routes/gallery.md](routes/gallery.md) |
| Followers | [routes/followers.md](routes/followers.md) |
| Ownership | [routes/ownership.md](routes/ownership.md) |
| Related / Similar / Add-On feeds | [routes/ref-feeds.md](routes/ref-feeds.md) |
| Category objects feed | [routes/category-feed.md](routes/category-feed.md) |
| Recipe left rail | [routes/recipe-left-rail.md](routes/recipe-left-rail.md) |
| Featured post on Details (recipe) | [routes/featured-post.md](routes/featured-post.md) |
| HTML / Page / Document tab (`html`, `page`, `legal_document`) | [routes/host-body-tabs.md](routes/host-body-tabs.md) |
| Signed offer / request Details: descriptions, Commitments, rating gate (`signed_offer`, `signed_request`) | [routes/signed-offer-page.md](routes/signed-offer-page.md) |
| Social links (left rail) | [routes/social-links.md](routes/social-links.md) |
| Governance left rail | [routes/governance-left-rail.md](routes/governance-left-rail.md) |
| Edit mode | [routes/edit-mode.md](routes/edit-mode.md) |
| Right rail | [routes/right-rail.md](routes/right-rail.md) |

## Verification

| Command | Purpose |
|---------|---------|
| `pnpm nx run web:typecheck` | Object page types |
| Manual | `/object/:id`, tab URLs, edit toggle, nested menu drill-down |

## Related code paths

| Path | Role |
|------|------|
| `apps/web/src/app/(app)/object/[object-id]/layout.tsx` | Head stage, Suspense boundary for the full page |
| `apps/web/src/app/(app)/object/[object-id]/object-page-full-section.server.tsx` | Viewer, full model, rails |
| `apps/web/src/app/(app)/object/[object-id]/page.tsx` | Tab body SSR orchestration |
| `apps/web/src/app/(app)/object/[object-id]/object-page-shell-client.tsx` | Client shell: hero state, tab + path sync |
| `apps/web/src/modules/object/presentation/components/object-head-shell.tsx` | Hero from the object head + skeletons |
| `apps/web/src/modules/object/presentation/components/object-primary-content.tsx` | Center column |
