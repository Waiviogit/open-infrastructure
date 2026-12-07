---
id: docs-spec-rate-limiting
title: Request rate limiting and API keys
description: How query-api identifies callers (internal key, API key, access token, IP), the limit tiers, response headers, error codes and rollout modes.
type: spec
status: active
scope: cross-cutting
tags: [platform, rate-limiting, api-keys, query-api, auth-api]
updated_at: 2026-12-07
related:
  - docs/apps/auth-api/spec/api-keys.md
  - docs/architecture/adr/in-process-rate-limiting.md
  - docs/spec/reject-codes.md
  - docs/spec/monetization.md
  - docs/apps/ipfs-gateway/spec/upload-rate-limit.md
---

# Request rate limiting and API keys

**Back:** [Spec index](README.md) · **Related:** [auth-api API keys](../apps/auth-api/spec/api-keys.md), [ADR: in-process rate limiting](../architecture/adr/in-process-rate-limiting.md), [reject codes](reject-codes.md)

query-api limits requests per **account** or, for anonymous callers, per **client IP**. Accounts are identified by an API key or by the user's own access token. Our own services send an internal key and are never limited.

## Who is calling

`RateLimitGuard` (global `APP_GUARD` in `apps/query-api/src/rate-limit/`) identifies the caller in this order:

| # | Request | Caller |
|---|---------|--------|
| 1 | `X-API-Key` equals `INTERNAL_API_KEY` | `internal` — not counted |
| 2 | `X-API-Key: opin_sk_…` | account that owns the key |
| 3 | any other `X-API-Key` value | 401 `API_KEY_INVALID` |
| 4 | `Authorization: Bearer opin_sk_…` | account that owns the key (for clients that only send a bearer token, e.g. some MCP clients) |
| 5 | `Authorization: Bearer <access JWT>` | the JWT subject; an invalid JWT counts as anonymous (routes that need a user keep their own `JwtAccessGuard`) |
| 6 | nothing of the above | anonymous: client IP after `trust proxy`, IPv6 grouped by /64 |

Key format, hashing and the 60-second lookup cache: [auth-api API keys](../apps/auth-api/spec/api-keys.md). If the key table cannot be read (database down), the caller is counted as anonymous instead of rejected.

## Tiers

| Tier | Who | Per minute | Per day (UTC) | Env override |
|------|-----|-----------|---------------|--------------|
| `internal` | `INTERNAL_API_KEY` | — | — | — |
| `standard` | any account (API key or access token) | 300 | 50 000 | `RATE_LIMIT_STANDARD_PER_MINUTE`, `RATE_LIMIT_STANDARD_PER_DAY` |
| `anon` | per IP / IPv6 /64 | 60 | 5 000 | `RATE_LIMIT_ANON_PER_MINUTE`, `RATE_LIMIT_ANON_PER_DAY` |

- All keys of one account and its own access token share **one** quota.
- Every account is `standard` today. A paid tier is added in `AccountTierResolver` (looks the account up); the guard and the counters do not change.
- Numbers are starting values; tune them from `observe` logs.

## Counting

Fixed windows in Redis, one counter per minute and one per UTC day: `query-api:cache:rate:<acct|ip>:<id>:<m|d>:<bucket>` (atomic `INCR` + TTL of window + 60 s). A burst may straddle two windows; accepted for now.

If Redis fails, the request passes (logged). Redis outages are alerted by the Redis client itself ([system alerts](system-alerts-reporting.md)).

## Responses

Counted requests carry the headers of the more constrained window:

| Header | Meaning |
|--------|---------|
| `RateLimit-Limit` | limit of that window |
| `RateLimit-Remaining` | requests left in it |
| `RateLimit-Reset` | seconds until it resets |

Over the limit (mode `enforce`): **429** with `Retry-After` (seconds) and a JSON body `{ "message": "…", "code": "…" }`:

| `code` | When |
|--------|------|
| `RATE_LIMIT_EXCEEDED` | per-minute limit |
| `QUOTA_EXCEEDED` | per-day quota (wins when both are exceeded) |

An unknown, revoked or malformed key: **401** `{ "code": "API_KEY_INVALID" }`. CORS exposes the `RateLimit-*` and `Retry-After` headers and allows `X-API-Key`.

MCP (`POST /query/mcp`) goes through the same guard: the key is a header of the HTTP connection, not a tool argument, and an over-limit call fails with HTTP 429 (not a JSON-RPC tool error).

## Modes (`RATE_LIMIT_MODE`)

| Mode | Behavior |
|------|----------|
| `off` (default) | nothing is counted; local development and e2e |
| `observe` | count, send `RateLimit-*` headers, log the first overflow per subject and window at `warn`; never block (an invalid key is counted as anonymous) |
| `enforce` | 429 / 401 as above. Requires `INTERNAL_API_KEY` (config validation fails otherwise) |

Rollout: deploy with `observe` and `INTERNAL_API_KEY` set in query-api **and** web, tune limits from the logs, then switch to `enforce`. Before `enforce`, check that `TRUST_PROXY` matches the proxy chain (behind a CDN: `2`, see [geoip.md](../apps/query-api/spec/geoip.md)), otherwise anonymous limits count the CDN node instead of the visitor.

## Exclusions

- `@SkipRateLimit()` routes: `POST /query/v1/internal/system-alerts` (own token).
- Swagger (`/query/v1/docs`) is served outside the Nest router and is not counted.
- `apps/web` sends `INTERNAL_API_KEY` on every server-side query-api request (`queryApiServiceHeaders()`); a spec fails if a file calls query-api without it.

## Account status

`GET /query/v1/rate-limit/me` (access JWT): `{ tier, limits: { per_minute, per_day }, usage: { minute, day } | null }`. Owner-private; not mirrored in MCP. Shown on the web page [`/api-keys`](../apps/web/spec/pages/api-keys/page.md).

## Other services

ipfs-gateway counts uploads per account with the same API keys, internal key, modes, codes and headers, but its own small limits (5 a minute, 100 a day) and its own mode variable (`UPLOAD_RATE_LIMIT_MODE`): [upload rate limit](../apps/ipfs-gateway/spec/upload-rate-limit.md). The shared pieces (decision, modes, codes, headers, internal key check) live in `@opden-data-layer/clients` (`libs/clients/src/rate-limit/`).
