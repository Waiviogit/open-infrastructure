---
id: web-pages-api-keys
title: API keys page
description: /api-keys in the tools hub — the signed-in account lists, creates and revokes API keys and sees its shared request quota.
type: spec
status: active
scope: web
tags: [web, page, tools, api-keys, rate-limiting]
updated_at: 2026-12-01
related:
  - docs/apps/web/spec/pages/tools/page.md
  - docs/apps/auth-api/spec/api-keys.md
  - docs/spec/rate-limiting.md
---

# API keys page

**Back:** [tools hub](../tools/page.md) · **Related:** [auth-api API keys](../../../../auth-api/spec/api-keys.md), [rate limiting](../../../../../spec/rate-limiting.md)

`/api-keys` — signed-in only (`signed-in-routes.ts` → `/sign-in`), `noindex`, disallowed in `robots.ts`. Tools hub sidebar item **API keys** between **Drafts** and **Settings**.

## What the user sees

| Block | Content |
|-------|---------|
| Header | Title, what keys are for, "send the key in the `X-API-Key` header" |
| Request quota | Used / limit this minute and today (UTC) from query-api; "not available" when query-api does not answer |
| Count + **Create key** | "Active keys: N of 5"; the button is disabled at the limit, with a hint to revoke one |
| List | Name, masked key with start and end `opin_sk_<keyId>…<last 4>`, creation date (formatted after mount: server and browser time zones differ); **Revoke** per key |

- **Create key** → dialog with a name (1–60 chars) → the full key is shown **once** in a dialog that backdrop and Escape do not close, with **Copy** and **Done**. The new key is added to the list without the secret.
- **Revoke** → confirm dialog naming the masked key → the key disappears. A key already revoked elsewhere (`not_found`) is removed too.
- Errors stay inside the dialog (`role="alert"`): limit reached has its own message; anything else is a generic retry message.

## Data

| Read / write | Backend | Code |
|--------------|---------|------|
| List keys (server, page render) | auth-api `GET /auth/v1/api-keys` | `loadApiKeysPageData` in `modules/api-keys/infrastructure/api-keys.server.ts` |
| Quota (server, page render) | query-api `GET /query/v1/rate-limit/me` | same |
| Create / revoke (server actions) | auth-api `POST` / `DELETE /auth/v1/api-keys` | `modules/api-keys/infrastructure/api-keys.actions.ts` |

Calls to auth-api go server-side over the internal network with the access cookie as bearer: `authApiAuthedFetch` (`shared/infrastructure/http/auth-api-authed-fetch.server.ts`), which shares its core (`authedJsonFetch`) with `queryApiAuthedFetch`. If the key list cannot be loaded, the page shows a reload message instead of an empty list.

## Loading

`api-keys/loading.tsx` and the page's `<Suspense>` fallback render `TitledListSkeleton`; the user and data are read inside `<Suspense>`.

## Code

`apps/web/src/modules/api-keys/` (domain / infrastructure / presentation, server barrel `server.ts`), route `app/(app)/(hub)/(tools-shell)/api-keys/`. Strings: `api_keys_*` in every locale. Tests: `api-keys-page-client.spec.tsx`, `api-keys-api.spec.ts`.
