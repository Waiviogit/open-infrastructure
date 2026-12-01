---
id: docs-apps-auth-api-spec-api-keys
title: auth-api API keys
description: Per-account API keys issued and revoked by auth-api under the user's access token; storage, format, limits and revocation.
type: spec
status: active
scope: auth-api
tags: [auth-api, api-keys, rate-limiting]
updated_at: 2026-12-01
related:
  - docs/spec/rate-limiting.md
  - docs/architecture/adr/in-process-rate-limiting.md
  - docs/apps/auth-api/overview.md
---

# auth-api API keys

**Back:** [auth-api overview](../overview.md) · **Related:** [rate limiting](../../../spec/rate-limiting.md), [ADR](../../../architecture/adr/in-process-rate-limiting.md)

A signed-in account creates API keys for its sites, bots and agents. query-api reads the keys to count requests per account ([rate limiting](../../../spec/rate-limiting.md)). Keys carry no plan: the tier is resolved in query-api.

## Endpoints

All routes require the access JWT (`Authorization: Bearer <access token>`, `JwtAccessGuard`). An API key cannot manage keys. The account is the JWT subject, normalized to lower case.

| Method | Path | Body | Response |
|--------|------|------|----------|
| GET | `/auth/v1/api-keys` | — | `{ items: [{ keyId, preview, label, createdAt }], maxActive }` — active keys, newest first, no secrets |
| POST | `/auth/v1/api-keys` | `{ label }` (trimmed, 1–60 chars) | `{ keyId, preview, label, createdAt, key }` — `key` is shown only here |

`preview` is the masked key, start and end: `opin_sk_<keyId>…<last 4 secret chars>`.
| DELETE | `/auth/v1/api-keys/:keyId` | — | 204 |

Errors (JSON `{ message, code }`):

| Status | `code` | When |
|--------|--------|------|
| 400 | — | invalid label or key id |
| 401 | — | missing or invalid access token |
| 404 | `API_KEY_NOT_FOUND` | key is unknown, belongs to another account or is already revoked |
| 409 | `API_KEYS_LIMIT_REACHED` | the account already has `5` active keys |

nginx allows `GET POST DELETE OPTIONS` on `/auth/`. The web page [`/api-keys`](../../web/spec/pages/api-keys/page.md) calls these routes server-side over the internal network.

## Key format

`opin_sk_<key_id>_<secret>` — `key_id` is 12 lower-case hex characters (public: lists, logs, lookup), `secret` is 64 hex characters (32 random bytes). Only `sha256(secret)` (hex) is stored. Generation, parsing and the constant-time comparison live in `@opden-data-layer/clients` (`libs/clients/src/api-key/`), shared with query-api.

## Storage

Table `api_keys` (migration `00082_api_keys.ts`, type `ApiKeysTable` in `@opden-data-layer/odl-db-types`):

| Column | Meaning |
|--------|---------|
| `key_id` | primary key |
| `account` | owner (Hive account) |
| `secret_hash` | hex SHA-256 of the secret |
| `secret_hint` | last 4 characters of the secret, for `preview` (16 of 256 bits) |
| `label` | owner's name for the key |
| `created_at` / `revoked_at` | revocation is a soft update; revoked keys are not listed |

Creation runs lock (`pg_advisory_xact_lock` per account) → count active → insert in one transaction, so parallel requests cannot pass the limit.

## Revocation

`DELETE` sets `revoked_at` and deletes query-api's cached lookup (`sharedRedisKey.queryApiApiKey(keyId)`), so the next request with that key gets 401. If Redis is unavailable, the cached entry still expires within 60 seconds.

## Code

| Piece | Path |
|-------|------|
| Controller + schemas | `apps/auth-api/src/controllers/api-keys.controller.ts`, `api-keys.schemas.ts` |
| Service | `apps/auth-api/src/domain/api-keys/api-keys.service.ts` |
| Repository | `apps/auth-api/src/repositories/api-keys.repository.ts` |
| Tests | `api-keys.service.spec.ts`, `api-keys.controller.spec.ts`, `api-keys.repository.db.spec.ts` (needs `POSTGRES_TEST_URL`) |
