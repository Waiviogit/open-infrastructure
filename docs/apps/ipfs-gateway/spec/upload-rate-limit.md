---
id: docs-apps-ipfs-gateway-spec-upload-rate-limit
title: Upload authentication and rate limit
description: Who may upload to ipfs-gateway (access JWT, opin_sk_ API key, internal key), the per-account upload limit, responses and rollout.
type: spec
status: active
scope: ipfs-gateway
tags: [ipfs-gateway, rate-limiting, api-keys]
updated_at: 2026-12-07
related:
  - docs/spec/rate-limiting.md
  - docs/apps/auth-api/spec/api-keys.md
  - docs/architecture/adr/in-process-rate-limiting.md
---

# Upload authentication and rate limit

**Back:** [ipfs-gateway overview](overview.md) · **Related:** [request rate limiting (query-api)](../../../spec/rate-limiting.md), [auth-api API keys](../../auth-api/spec/api-keys.md)

`POST /ipfs-gateway/upload/image` and `POST /ipfs-gateway/upload/file` need an account and count against that account's upload limit. The same principles as query-api apply ([rate limiting](../../../spec/rate-limiting.md)) with much smaller numbers. Size is capped separately (`upload.constants.ts`, nginx `client_max_body_size`).

## Who is uploading

`UploadAccessGuard` (`apps/ipfs-gateway/src/upload-access/`) identifies the caller in this order. Authentication is always on, whatever the mode.

| # | Request | Caller |
|---|---------|--------|
| 1 | `X-API-Key` equals `INTERNAL_API_KEY` | `internal`: our backend services, not counted |
| 2 | `X-API-Key: opin_sk_…` | account that owns the key |
| 3 | any other `X-API-Key` value | 401 `API_KEY_INVALID` |
| 4 | `Authorization: Bearer opin_sk_…` | account that owns the key |
| 5 | `Authorization: Bearer <access JWT>` | the JWT subject |
| 6 | nothing valid | 401 |

There is no anonymous upload. `apps/web` uploads with the signed-in user's access JWT (server actions forward it), so a user has the same limit on the site and through the API.

### API keys

ipfs-gateway has no database: it asks auth-api, which owns `api_keys`, through `POST /auth/v1/internal/api-keys/verify` signed with `INTERNAL_API_KEY` ([auth-api API keys](../../auth-api/spec/api-keys.md#internal-verification)). A confirmed key is cached for 60 seconds by key id together with the hash of its secret (`ipfs-gateway:cache:api-key:<keyId>`); auth-api deletes the entry when the key is revoked. An invalid key is not cached, so a wrong secret sent with someone's key id cannot block the owner.

If the key cannot be checked (auth-api unreachable, `INTERNAL_API_KEY` unset, or our service key rejected), the upload answers **503** `{ "code": "API_KEY_CHECK_UNAVAILABLE" }`. JWT and internal callers are not affected. A rejected service key is reported to the ops bot (`EXTERNAL_API_ALERTS`, credential `INTERNAL_API_KEY`).

## Limits

| Window | Default | Env override |
|--------|---------|--------------|
| per minute | 5 | `UPLOAD_RATE_LIMIT_PER_MINUTE` |
| per UTC day | 100 | `UPLOAD_RATE_LIMIT_PER_DAY` |

- Image and file uploads share one counter per account; all keys of an account and its access token share it too.
- Counters are fixed windows in Redis: `ipfs-gateway:cache:upload-rate:<account>:<m|d>:<bucket>` (`INCR` + TTL of the window + 60 s). If Redis fails, the upload passes (logged).
- Defaults live in `constants/upload-rate-limit.constants.ts`. The upload limit is separate from query-api's request limits.

## Responses

Counted uploads carry `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` of the more constrained window. Over the limit in `enforce` mode: **429** with `Retry-After` (seconds) and `{ "message": "…", "code": "…" }`:

| `code` | When |
|--------|------|
| `RATE_LIMIT_EXCEEDED` | per-minute limit |
| `QUOTA_EXCEEDED` | per-day quota (wins when both are exceeded) |

`apps/web` maps them to `rate_limited` / `upload_quota_exceeded` (`ipfsUploadLimitError` in `apps/web/src/shared/domain/ipfs-upload-limit.ts`) and shows `ipfs_upload_rate_limited` / `ipfs_upload_quota_exceeded`.

## Reading the limits (`GET /ipfs-gateway/upload/rate-limit/me`)

Clients, agents and playbooks read the current numbers here instead of copying them. The route authenticates like an upload (`UploadCallerGuard`: access JWT, `opin_sk_` key, or the internal key) and is never counted.

```json
{
  "mode": "enforce",
  "limits": { "per_minute": 5, "per_day": 100 },
  "usage": { "minute": 2, "day": 17 },
  "reset": { "minute_sec": 34, "day_sec": 51020 }
}
```

- `limits` is `null` for the internal key (not limited); `usage` is `null` for it and when Redis is unavailable.
- `usage` counts uploads in the current minute and UTC day (all keys of the account and its access token together); in mode `off` nothing is counted.
- agent-wallet exposes it as the MCP tool `ipfs_upload_limits`; its upload tools also return `rateLimit` from the `RateLimit-*` headers.

## Modes (`UPLOAD_RATE_LIMIT_MODE`)

Separate from query-api's `RATE_LIMIT_MODE`: both apps read the same compose `.env`, and the two roll out independently.

| Mode | Behavior |
|------|----------|
| `off` (default) | uploads are authenticated but not counted |
| `observe` | count, send `RateLimit-*` headers, log the first overflow per account and window at `warn`; never block |
| `enforce` | 429 as above |

Rollout: set `INTERNAL_API_KEY` in auth-api and ipfs-gateway (the shared `.env` already has it when query-api uses it), deploy with `observe`, check the logs (creating an object can upload several images and an ODL envelope within a minute), then switch to `enforce`.

## Code

| Piece | Path |
|-------|------|
| Guard, caller identification, counters | `apps/ipfs-gateway/src/upload-access/` |
| Limits route | `controllers/upload-limits.controller.ts`, `upload-access/upload-limits.service.ts` |
| auth-api client and key cache | `upload-access/auth-api-keys.client.ts`, `upload-access/api-key-verifier.service.ts` |
| Shared decision, modes, error codes, headers | `@opden-data-layer/clients` (`libs/clients/src/rate-limit/`) |
| Tests | `upload-access/*.spec.ts`, `config/env.validation.spec.ts` |
