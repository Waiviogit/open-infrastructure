---
id: docs-architecture-adr-in-process-rate-limiting
title: 'ADR: In-process rate limiting with account API keys'
description: Why query-api enforces rate limits itself (global guard) instead of a separate gateway, why auth-api issues API keys, and why counters fail open.
type: adr
status: active
scope: platform
tags: [platform, adr, rate-limiting, api-keys]
updated_at: 2026-12-01
related:
  - docs/spec/rate-limiting.md
  - docs/apps/auth-api/spec/api-keys.md
  - docs/architecture/overview.md
  - docs/spec/monetization.md
---

# ADR: In-process rate limiting with account API keys

**Status:** Accepted
**Date:** 2026-12-01
**Context:** [architecture overview](../overview.md) §5–6, [monetization](../../spec/monetization.md)

## 1. Context

Partners (own sites, bots, agents) call query-api directly. We need to limit them per account, not per IP, without limiting our own site. The architecture overview describes a separate API Gateway/Rate-Limit service and a Dashboard/Billing service that issues tokens; neither exists, and only one service (query-api) needs limits today.

## 2. Decision

1. **Identity.** An account proves itself with its Hive key once (existing auth-api sign-in) and then issues **API keys** under that session. No separate partner registration.
2. **Issuing is auth-api's job.** Keys are credentials, like challenges and sessions: auth-api creates, lists and revokes them (`/auth/v1/api-keys`). query-api only reads `api_keys` to verify a key. The key format and hashing live in one shared module (`@opden-data-layer/clients` `api-key`), so issuer and verifier cannot drift apart.
3. **Enforcement is in-process.** A global `APP_GUARD` in query-api counts requests in Redis. The decision logic has no Nest or Express dependency. Since 2026-12-07 it lives in `@opden-data-layer/clients` (`libs/clients/src/rate-limit/`), shared with the second consumer, ipfs-gateway uploads ([upload rate limit](../../apps/ipfs-gateway/spec/upload-rate-limit.md)).
4. **Plan is not in the token.** Tokens and keys only say *which account*. The tier is resolved per request (`AccountTierResolver`), so a paid plan is added without reissuing keys or touching auth-api.
5. **Fail open.** If Redis (counters) or Postgres (key lookup) fails, the request passes (counted as anonymous for a failed key lookup). Denying all public reads because a counter store is down is worse than a short period without limits; outages are alerted separately. Exception: ipfs-gateway uploads have no anonymous tier, so an API key that cannot be verified answers 503 there (JWT uploads still work); a counter failure still lets the upload pass.
6. **Our own traffic** carries `INTERNAL_API_KEY` from env and is never counted.

## 3. Rules

| # | Rule | Enforcement |
|---|------|-------------|
| 1 | Only auth-api writes `api_keys`; query-api reads it; services without the database (ipfs-gateway) verify keys through auth-api's internal route | Code review; query-api repository has a single read method |
| 2 | Key generation, parsing and hash comparison come from `@opden-data-layer/clients` only | Code review |
| 3 | Every web → query-api request sends `queryApiServiceHeaders()` | `query-api-service-headers.guard.spec.ts` |
| 4 | `enforce` mode requires `INTERNAL_API_KEY` | query-api env validation |
| 5 | Tier lookup goes through `AccountTierResolver` | Code review |

## 4. Divergence from the overview

This replaces, for now, the separate gateway (overview §5), dashboard-issued tokens (§6 "Dashboard → Gateway contract") and "gateway failure must fail closed" (§9). Revisit when another service needs the same limits or billing is added.
