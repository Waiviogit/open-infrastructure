---
id: web-business-overview
title: Business (OBL) UI
description: Private `/business` area and offer/request discovery for Open Business Layer.
type: spec
status: active
scope: web
tags: [web, business, obl]
updated_at: 2026-11-19
related:
  - docs/apps/web/spec/overview.md
  - docs/spec/open-business-layer.md
  - docs/apps/query-api/spec/obl.md
  - docs/apps/web/spec/theme.md
---

# Business (OBL) UI

**Back:** [web overview](../overview.md) · **Platform:** [Open Business Layer](../../../../spec/open-business-layer.md) · **API:** [query-api OBL](../../../query-api/spec/obl.md)

## Purpose

**Business** workspace for OBL: public discover catalog, private offer/request management, mutual-ledger relationships, invoices, payments, and disputes.

Implementation module: `apps/web/src/modules/business/`.

Hub chrome: `/business*` lives under `(app)/(hub)` with FEED / DISCOVER / MARKET section nav (`AppSectionNav`). MARKET is active on these routes. See [home](../home/page.md). Public `/offers` and `/requests` discovery routes stay outside the hub group (no section nav).

Market follows the Feed hub layout:

- **Tab band** (`HubMarketTabBand`, rendered by the hub layout next to `HubFeedTabBand`): Catalog · My offers · My requests · Relationships · Arbitration · Dispute resolution, text only (no icons); the active tab comes from the path (`businessNavIdForPath`, `domain/business-nav.ts`) and follows the optimistic target. Scrolls with arrows on narrow screens. Guests see **Catalog** only (`businessNavItems(signedIn)`): the hub layout streams the viewer through `HubMarketTabBandUser` inside `<Suspense>` with the guest band as fallback, like the app header.
- **Titles**: every page has `generateMetadata`; entity pages read `<entity> · <kind>` (`Logo design · v2 · Invoice`) so tabs of the same contract stay apart (`infrastructure/business-metadata.server.ts`).
- **i18n**: every `business_*` key is translated in all 24 locales (only true cognates such as `Status`, `Null`, `v{version}` stay as in English). Add keys with `pnpm i18n:add-keys`; `--overwrite` updates values in place.
- **Page grid** (`BusinessPageShell`): context rail | content | right column (`--shell-left-width` / `--shell-right-width`). List pages put their context in the rail (catalog kind + filters, Drafts / Published / Retired, Open / Resolved); entity pages (`variant="entity"`) use a display heading and, without a rail, span the whole grid (no empty rail column).
- **Below `lg`**: the rail opens in a left drawer from a trigger named after the active row (`BusinessMobileRail`, e.g. `Drafts ▾`): the same tinted pill as Feed's `My feed ▾` and the Discover / Favorites `All ▾` crumb (`MOBILE_MENU_PILL_CLASS`), inside a 44px tap area; catalog filters use `MobileFilterButton` + `MobileFilterSheet` and applied filters show as chips.
- **Loading**: every route uses `BusinessPageSkeleton` (same grid), entry routes reset scroll with `ScrollToTopOnEnter`; the public offer page uses `PublicOfferSkeleton`.

## Theme tokens (mandatory)

All Business UI styling uses semantic tokens from [`apps/web/src/styles/theme.css`](../../../../../../apps/web/src/styles/theme.css). The file header documents mandatory rules (no raw hex, no default Tailwind scale). See [theme.md](../theme.md) and [apps/web/AGENTS.md](../../../../../../apps/web/AGENTS.md).

PR review: reject `#…`, `rgb(`, `text-sm`/`text-lg`, `rounded-md`, or inline colors unless listed as an AGENTS.md exception.

## Auth

| Area | Gate |
|------|------|
| `/business/manage/**` | `requireBusinessUser()` → redirect `/sign-in` |
| `/business/relationships/**`, `/business/arbitration`, `/business/contracts/**`, `/business/invoices/**`, `/business/disputes/**`, `/business/service-orders/**`, `/business/reports/**` | `requireBusinessUser()` |
| `/business`, `/business/offers`, `/business/requests` (discover) | Public |
| `/offers/.../versions/:v`, `/requests/.../versions/:v` | Public read; sign requires wallet session |

Discover stays on the section nav (Feed / Discover / Market). Logged-in account menu → **Orders** opens `/business/relationships` (`logged-in-header-actions.tsx`).

## Route map

| Route | Role |
|-------|------|
| `/business` | Redirect → `/business/offers` |
| `/business/offers`, `/business/requests` | Discover catalog (`?author=`, `?q=`); Offers / Requests tab links |
| `/business/manage/offers/drafts` \| `published` \| `retired` | Private offer management |
| `/business/manage/requests/drafts` \| `published` \| `retired` | Private request management |
| `/business/manage/offers/new`, `/business/manage/requests/new` | Create draft → editor |
| `/business/manage/offers/drafts/:draftId` | 8-step editor, autosave, publish |
| `/business/manage/offers/:offerId` | Owner detail, retire, new version |
| `/business/manage/offers/:offerId/versions/:version` | Authenticated version read / sign |
| `/business/relationships` | Counterparty list |
| `/business/arbitration` | Arbiter dispute inbox ([arbitration.md](arbitration.md)) |
| `/business/relationships/:account` | Balance cards + tabs |
| `/business/contracts/:contractId` | Contract drill-down |
| `/business/invoices/:invoiceId` | Invoice drill-down |
| `/business/service-orders/:serviceOrderId` | Service order drill-down |
| `/business/reports/:reportId` | Report drill-down |
| `/business/disputes/:disputeId` | Dispute drill-down |
| `/offers`, `/requests` | Redirect → discover |
| `/offers/:id/versions/:v`, `/requests/:id/versions/:v` | Public sign + disclosures |
| `/business/offers/*`, `/business/requests/*` (legacy manage paths) | Redirect → `/business/manage/...` |

Path builders: `modules/business/domain/routes.ts`. The redirects above are `redirects()` in
`apps/web/next.config.js` (307 before rendering).

## Data paths

| Concern | Path |
|---------|------|
| Draft CRUD | Server Actions → `GET/PATCH /query/v1/users/:author/obl-drafts` |
| Offers read | `obl-offers.server.ts` → query-api |
| Ledger / relationships | `obl-ledger.server.ts` |
| Broadcast | `useOblBroadcast` + `useOblCustomJsonId` + `@opden-data-layer/hive-broadcast` |
| USD→WAIV (client) | BFF `GET /api/business/convert-usd-to-waiv` |

Child specs: [offers.md](offers.md), [relationships.md](relationships.md), [arbitration.md](arbitration.md), [blockchain-actions.md](blockchain-actions.md), [ui-building-blocks.md](ui-building-blocks.md).

## Verification

```bash
pnpm nx run web:typecheck
pnpm check:web-i18n-utf8
pnpm nx test web -- --testPathPatterns=business
pnpm nx run web:verify-production-build
```
