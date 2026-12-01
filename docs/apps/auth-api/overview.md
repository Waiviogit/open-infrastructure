---
id: docs-apps-auth-api-overview
title: auth-api
type: overview
status: active
scope: auth-api
tags: [auth-api, overview]
updated_at: 2026-12-01
related:
  - docs/README.md
  - docs/apps/auth-api/spec/challenge-flow.md
  - docs/apps/auth-api/spec/api-keys.md
---

# auth-api

**Back:** [docs README](../../README.md)

## Purpose

NestJS service for Hive-based login (Keychain challenge-response, HiveAuth payload verification, HiveSigner OAuth callback) and issuance of **first-party** JWT access + refresh tokens. Protected APIs should accept only `Authorization: Bearer <access_token>` issued here. Signed-in accounts also issue and revoke **API keys** for their apps ([api-keys.md](spec/api-keys.md)).

## Stack

- NestJS, Kysely + PostgreSQL (tables `auth_challenges`, `auth_identities`, `refresh_sessions`, `api_keys`)
- Redis: only to drop query-api's cached API key lookup on revocation
- `@nestjs/jwt`, `@hiveio/dhive` (signature verification), `hivesigner` (authorize URL builder)
- Migrations: `libs/migrations/src/postgres/odl/00001_odl_schema.ts` (includes auth tables)

## HTTP surface

Base URL shape: `http://<host>:<port>/auth/v1/...` (global prefix `auth`, URI versioning `v1`). See [challenge-flow.md](spec/challenge-flow.md).

## Verification

```bash
pnpm nx build auth-api
pnpm nx serve auth-api
```

Requires `JWT_SECRET` and Postgres with auth tables migrated (`pnpm migrate:latest` from repo root).

## Feature specs

| Spec | Description |
|------|-------------|
| [challenge-flow.md](spec/challenge-flow.md) | Provider flows and endpoints |
| [api-keys.md](spec/api-keys.md) | `GET/POST/DELETE /auth/v1/api-keys` — the account's API keys (access JWT) |
