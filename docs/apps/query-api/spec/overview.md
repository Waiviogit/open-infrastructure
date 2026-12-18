---
id: docs-apps-query-api-spec-overview
title: query-api
description: Read-path HTTP API for objects, feeds, search, and governance-masked projections.
type: overview
status: active
scope: query-api
tags: [query-api, overview]
updated_at: 2026-12-18
related:
  - docs/README.md
  - docs/spec/objects-domain.md
  - docs/spec/governance-resolution.md
  - docs/apps/chain-indexer/spec/overview.md
---

# query-api

Read-path API — governance masking, object resolution (via shared domain libraries).

**Back:** [Documentation index](../../../README.md) · **Related:** [Objects domain](../../../spec/objects-domain.md), [Governance resolution](../../../spec/governance-resolution.md), [chain-indexer](../../chain-indexer/spec/overview.md) (write path)

## Purpose

The **query-api** application is the **read path**: it serves HTTP endpoints that assemble **ResolvedView** payloads with tenant- and request-scoped governance masks applied. It does **not** ingest blockchain data; neutral state comes from **chain-indexer** (see [architecture overview](../../../architecture/overview.md)).

## Feature specs

| Feature | Description |
|---------|-------------|
| [User profile endpoint](users-profile-endpoint.md) | `GET /query/v1/users/:name/profile` |
| [User head](user-head.md) | `GET /query/v1/users/:name/head` — viewer-independent hero fields from the indexed row |
| [User notification settings](user-notification-settings.md) | `GET /query/v1/users/:name/notification-settings` |
| [User account sidebar](users-account-sidebar.md) | `GET /query/v1/users/:name/account-sidebar` |
| [User social lists](user-social-lists.md) | `GET .../:name/followers`, `/following`, `/following-objects` |
| [User moderation lists](user-moderation-lists.md) | `GET .../:name/hidden-posts`, `/muted` — what the account hid and muted |
| [OSL messaging](osl-messaging.md) | Channels, object activity, `POST .../:name/following-objects/messages` |
| [User account authority lists](user-account-auths-endpoint.md) | `GET .../:name/authority-grantors`, `/authority-grantees` |
| [Categories](categories.md) | `GET /query/v1/users/:name/categories` (one category type, live counts, display rules) |
| [Discover](discover.md) | `GET /query/v1/discover/objects`, `/discover/users`, `/discover/tag-categories`; text and box filters on `object_search_docs` |
| [Discover categories](discover-categories.md) | `GET /query/v1/discover/categories`; `category_path` on Discover objects and facets |
| [The Other category](category-other.md) | Objects of a category level in none of its shown children: `other_count`, `other`, the last-page block |
| [Category objects feed](category-objects.md) | `GET /query/v1/categories/objects` |
| [Favorites lists, sections, filters](shop-feed-endpoints.md) | `GET .../shop-objects`, `GET .../shop-sections`, `GET .../shop/filters` |
| [User favorites + Favorites scope](users-favorites-endpoint.md) | `GET .../favorites/types`, `GET .../favorites`, `POST .../favorites/map` |
| [User expertise](user-expertise.md) | `GET .../expertise/counters`, `GET .../expertise/objects` |
| [Object experts](object-experts.md) | `GET .../objects/:id/experts` |
| [User blog feed endpoint](user-blog-feed-endpoint.md) | `POST /query/v1/users/:name/blog` |
| [User threads feed endpoint](user-threads-feed-endpoint.md) | `POST /query/v1/users/:name/threads` |
| [User comments feed endpoint](user-comments-feed-endpoint.md) | `POST /query/v1/users/:name/comments` (Hive) |
| [User mentions feed endpoint](user-mentions-feed-endpoint.md) | `POST /query/v1/users/:name/mentions` (`post_mentions`) |
| [User activity endpoint](user-activity-endpoint.md) | `POST /query/v1/users/:name/activity` (Hive `get_account_history`) |
| [User WAIV wallet](user-waiv-wallet-endpoint.md) | `GET /query/v1/users/:name/wallet/waiv`, `POST .../wallet/waiv/history`, `GET .../wallet/engine/:symbol/delegations` |
| [User ENGINE wallet](user-engine-wallet-endpoint.md) | `GET /query/v1/users/:name/wallet/engine`, `POST .../wallet/engine/history` |
| [WAIV token page](waiv-endpoints.md) | `GET /query/v1/waiv/stats`, `GET /query/v1/waiv/swaps` — WAIV stats and pool-wide swap history |
| [Engine price chart](currency-engine-chart.md) | `GET /query/v1/currency/engine/chart` — periods `1d`…`all`, intraday by `created_at` |
| [User ENGINE swap / deposit / withdraw](user-engine-swap-endpoints.md) | `GET .../engine/swap/list`, `POST .../engine/swap/quote`, `GET .../engine/deposit/list`, `GET .../engine/deposit/address`, `GET .../engine/withdraw/list`, `POST .../engine/withdraw/quote` |
| [User HIVE wallet](user-hive-wallet-endpoint.md) | `GET .../wallet/hive`, `GET .../wallet/hive/delegations`, `GET .../wallet/hive/rc-delegations` |
| [User HIVE Changelly withdraw](user-hive-changelly-withdraw.md) | `GET .../wallet/hive/withdraw/range`, `POST .../withdraw/estimate`, `POST .../withdraw/create` |
| [User HIVE Changelly deposit](user-hive-changelly-deposit.md) | `GET /wallet/hive/deposit/currencies`, `GET .../wallet/hive/deposit/range`, `POST .../deposit/estimate`, `POST .../deposit/create`, `GET .../deposit/status/:exchangeId`, `GET .../deposit/history` |
| [Hive advanced report](user-hive-advanced-report-endpoint.md) | `POST /query/v1/wallet/hive/advanced-report`, `POST .../exemptions` |
| [WAIV advanced report](user-waiv-advanced-report-endpoint.md) | `POST /query/v1/wallet/waiv/advanced-report` |
| [WAIV generated report](user-waiv-generated-report-endpoint.md) | `POST/GET /query/v1/wallet/waiv/generated-reports`, rows, stop |
| [Single post endpoint](single-post-endpoint.md) | `GET /query/v1/posts/:author/:permlink` |
| [Home feed](home-feed.md) | `POST /query/v1/posts/feed` |
| [Hub feed](hub-feed.md) | `POST /query/v1/feed/{posts,threads,activity,updates}` — hub tabs filtered by the left rail |
| [Hub feed filters](hub-feed-filters.md) | `GET /query/v1/users/:name/feed-filters` (+ `/users`, `/objects`) — rail follows with 3-day counters |
| [Followed objects feeds](followed-objects-feeds.md) | `POST /query/v1/users/:name/following-objects/{threads,updates}` (hub Threads / Updates tabs) |
| [Post discussion endpoint](post-discussion-endpoint.md) | `GET /query/v1/posts/:author/:permlink/discussion` |
| [Post voters endpoint](post-voters-endpoint.md) | `GET /query/v1/posts/:author/:permlink/voters` |
| [Post reward](post-reward.md) | `reward` + `waivRewardEligible` on post payloads |
| [User post drafts](user-post-drafts-endpoint.md) | Draft CRUD (Bearer JWT, same `JWT_SECRET` as auth-api) |
| [Activity message notes](activity-message-notes.md) | `GET/POST/DELETE /query/v1/messages/:messageId/notes`, `PATCH/DELETE …/notes/:noteId` (Bearer JWT, owner only, 10 per message) — **paused, routes not registered** |
| [Search](search.md) | `GET /query/v1/search`, `GET /query/v1/search/counts` |
| [Google Maps places](places.md) | `GET /query/v1/places/search`, `/places/:place_id`, `/places/:place_id/object` (IP-biased, dedup by `identifier googleMaps`) |
| [Objects resolve](objects-resolve.md) | `POST /query/v1/objects/resolve` (`aggregateRating` semantics) |
| [Object head](object-head.md) | `GET /query/v1/objects/:id/head` — viewer-independent hero fields for the object page |
| [Objects resolve-nested](objects-resolve-nested.md) | `POST /query/v1/objects/resolve-nested` (optional `update_types`) |
| [Object avatar fallback](object-avatar-fallback.md) | `fields.image` from parent when child has no `image` |
| [Object ref lists](object-ref-list-endpoints.md) | `GET .../related`, `/similar`, `/add-on` |
| [Object field references](object-field-references.md) | `GET .../field-references`, `/field-references/:type` |
| [Object update by id](object-update-by-id-endpoint.md) | `GET .../objects/:id/updates/:updateId` |
| [Update voters](update-voters-endpoint.md) | `GET .../objects/:id/updates/:updateId/voters` |
| [Object variant options](object-options.md) | `GET .../options` — aggregated Color/Size selectors |
| [Object Related album](object-related-album.md) | `GET .../gallery/related/preview`, `GET .../gallery/related` |
| [Object posts feed](object-posts-feed.md) | `POST /query/v1/objects/:id/posts` (Social tab) |
| [Object featured post](object-featured-post.md) | `GET /query/v1/objects/:id/featured-post` — top pin, else newest post (recipe Details) |
| [Object threads feed](object-threads-feed.md) | `POST /query/v1/objects/:id/threads` (Social > Threads) |
| [Object SEO](object-seo.md) | SEO fields on resolved objects |
| [Governance request headers](governance-headers.md) | `X-Governance-Object-Id`, `X-Governance-Admin` — per-request governance merge and admin |
| [MCP agent mirror](mcp.md) | `POST /query/mcp` — live data tools for agents |
| [Affiliate links](affiliate-links.md) | Optional `affiliateLinks` + `?country=` on shop, favorites, lists, discover, object page, post objects |
| [Instacart recipe link](instacart-recipe-link.md) | `GET …/objects/:id/instacart-link` — recipe-only Instacart URL (storefront or IDP) |
| [OpenAI client](openai.md) | Optional `OpenAiJsonClient` for JSON-schema completions |
| [System alerts ingest](system-alerts-ingest.md) | Internal `POST /query/v1/internal/system-alerts`: relays web server errors to the ops Telegram bot |
| [Rate limiting](../../../spec/rate-limiting.md) | Global guard: per-account (API key / access token) or per-IP limits, `GET /query/v1/rate-limit/me` |
| [GeoIP lookups](geoip.md) | GeoLite2-City in-process country / lat-lon; `trust proxy` + client IP |
| [OBL reads](obl.md) | Offer search, mutual ledger, balance, USD→WAIV conversion, offer drafts |

## Verification

| Command | Purpose |
|---------|---------|
| `pnpm nx serve query-api` | Dev server |
| `pnpm nx build query-api` | Production build |
| `pnpm nx test query-api` | Unit tests |

**Related code:** [`apps/query-api/`](../../../../apps/query-api/).
