---
id: docs-spec-system-alerts
title: System alerts transport
description: Operator alert contract (v2), Redis stream transport and the ops Telegram delivery — source of truth for both repos.
type: spec
status: active
scope: cross-cutting
tags: [notifications, redis, system-alerts, monitoring]
updated_at: 2026-12-01
related:
  - docs/spec/system-alerts-reporting.md
  - docs/apps/notifications/spec/telegram-ops-bot.md
  - docs/apps/scheduler/spec/system-health.md
  - docs/apps/query-api/spec/system-alerts-ingest.md
---

# System alerts transport

Cross-cutting queue for **operator-facing** alerts (crashes, rejected API keys, DB/Redis outages, stuck loops). Not used for per-user Hive notifications. What to report and how apps are wired: [system-alerts-reporting.md](system-alerts-reporting.md).

## Flow

```
any app ── SystemErrorReporter ──XADD──► notifications:queue:system-alerts ──► notifications TelegramOpsSenderService ──► ops chats
web (no Redis) ── POST /query/v1/internal/system-alerts ──► query-api ── SystemErrorReporter ──┘
open-data-layer-specialists apps ── @odl-private/system-alerts (copy of this contract) ──XADD──┘
```

### Web relay token

`SYSTEM_ALERTS_INGEST_TOKEN` — shared secret between `web` and `query-api` (both read the root `.env` on the host; one line covers both). It guards the public `POST /query/v1/internal/system-alerts` so nobody else can post into the ops chat. Unset = endpoint returns 404 and web server errors are not relayed; every other alert still works. Generate with `openssl rand -hex 32`. Details: [system-alerts-ingest.md](../apps/query-api/spec/system-alerts-ingest.md).

## Contract

- Library: `@opden-data-layer/system-alerts` (`libs/system-alerts`). A copy lives in **open-data-layer-specialists** `@odl-private/system-alerts` (that repo cannot import `@opden-data-layer/*`). This file is the source of truth: change both copies together. Both contract specs keep the same fixture payload.
- Stream: `notifications:queue:system-alerts` (`SYSTEM_ALERT_STREAM_KEY`), `XADD MAXLEN ~ 10000` (`SYSTEM_ALERT_STREAM_MAX_LEN`)
- Payload field: `payload` — JSON `SystemAlert`, validated with `systemAlertSchema`
- Consumer group: `system-alerts-ops` (notifications ops bot)

| Field | Required | Notes |
|-------|----------|-------|
| `source` | yes | Nx project name of the producer (`query-api`, `instagram-sync`, `web`, …) |
| `severity` | yes | `critical` \| `error` \| `warn` \| `info` |
| `title` | yes | Stable per failure kind (used for throttling); ids go to `lines` / `context` |
| `lines` | yes | Free-text details |
| `occurredAt` | yes | ISO timestamp |
| `category` | no | `crash` \| `http` \| `infra` \| `external-api` \| `job` \| `stuck-loop` \| `health` |
| `fingerprint` | no | sha1 of source + category + title + error class + first stack frame (or an explicit key) |
| `error` | no | `{ name, message, stack }` — stack bounded to 3000 chars, includes `Caused by:` chain |
| `context` | no | Flat string map: `env` (`DEPLOY_ENV`), `host` (`HOSTNAME`), `version` (`APP_VERSION` = image git SHA), route, api, credential **name**, job, … |
| `repeatCount` | no | Occurrences suppressed by the throttle since the previous delivered alert |

v1 payloads (no optional fields, severity `warn|error|info`) stay valid.

## Throttle

`SystemErrorReporter` sends the first occurrence of a fingerprint immediately (`SET NX EX 600` on `system-alerts:lock:throttle:{fp}`), counts repeats inside the window (`system-alerts:cache:repeat:{fp}`, TTL 1200 s) and attaches the count to the next delivered alert. Keys are shared by every producer in both repos. When Redis is unreachable the throttle falls back to process memory.

## Delivery

`apps/notifications` `TelegramOpsSenderService` renders `renderSystemAlertHtml` (Telegram HTML: severity icon, source, category, title, lines, context, error, stack in `<pre>`, cut to 4096 chars — stack first) and fans out to `ops_telegram_subscribers`. Details: [telegram-ops-bot.md](../apps/notifications/spec/telegram-ops-bot.md).

**Do not** call the Telegram Bot API from producers. **Do not** reuse `notifications:queue:telegram`.

## Deploy order

Deploy `notifications` before producers that send `critical` or v2 fields: an older consumer drops payloads it cannot validate.

## Verification

```bash
pnpm nx test system-alerts
pnpm nx run system-alerts:typecheck
pnpm check:system-alerts-wiring
```
