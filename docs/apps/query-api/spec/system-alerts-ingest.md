---
id: docs-apps-query-api-spec-system-alerts-ingest
title: System alerts ingest endpoint
description: Internal endpoint that relays apps/web server errors into the system alerts stream.
type: spec
status: active
scope: query-api
tags: [query-api, system-alerts, web]
updated_at: 2026-12-01
related:
  - docs/spec/system-alerts.md
  - docs/spec/system-alerts-reporting.md
---

# System alerts ingest endpoint

`apps/web` has no Redis, so its server errors reach the ops Telegram bot through query-api.

## Endpoint

`POST /query/v1/internal/system-alerts` — `202` on success.

| Header | Value |
|--------|-------|
| `x-system-alerts-token` | `SYSTEM_ALERTS_INGEST_TOKEN` (same value in web and query-api env) |

Body (`webErrorReportSchema`): `title`, `method`, `routePath` (route file path, e.g. `/objects/[id]`), `routeType` (`render` \| `route` \| `action` \| `proxy`), `error { name, message, stack? }`, `digest?`. All fields are length-bounded.

| Result | Status |
|--------|--------|
| Token not configured on query-api | `404` (endpoint disabled) |
| Missing or wrong token (timing-safe compare) | `401` |
| Invalid body | `400` |
| Accepted | `202` — relayed as `source: web`, `severity: error`, `category: http`; the shared throttle applies |

## Producer

`apps/web/src/instrumentation.ts` `onRequestError` (Node runtime) → `shared/infrastructure/system-alerts/report-request-error.server.ts`: one relay per route + error class per minute per instance, 3 s timeout, never throws. Unset token = no relay.

## Code

- `apps/query-api/src/controllers/system-alerts.controller.ts`
- `apps/query-api/src/domain/system-alerts-ingest/`
