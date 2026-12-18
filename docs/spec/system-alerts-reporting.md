---
id: docs-spec-system-alerts-reporting
title: System alerts reporting rules
description: Which failures every app reports to the ops Telegram bot, with what severity, and how apps are wired.
type: spec
status: active
scope: cross-cutting
tags: [monitoring, system-alerts, errors]
updated_at: 2026-12-18
related:
  - docs/spec/system-alerts.md
---

# System alerts reporting rules

Every service sends failures that need an operator to the ops Telegram bot through `SystemErrorReporter` (contract and transport: [system-alerts.md](system-alerts.md)). The reporter does not know where alerts go (`SYSTEM_ALERT_SINK` port, Redis stream by default), throttles repeats and never throws.

## What to report

| Situation | Severity | Category | How |
|-----------|----------|----------|-----|
| Our credential rejected by an external API (401 / 402 / 403) | `critical` | `external-api` | `EXTERNAL_API_ALERTS` port → `reportOwnCredentialStatus(...)` |
| Our credential rate limited (429) | `warn` | `external-api` | same |
| Postgres unreachable (pool error, connection-class query error) | `critical` | `infra` | `withPgPoolAlerts` + `kyselyConnectivityAlertLog` |
| Redis unreachable ≥ 10 s (reported on recovery) | `critical` | `infra` | automatic (`RedisOutageAlertsService`) |
| `uncaughtException` / `unhandledRejection` (process exits 1) | `critical` | `crash` | automatic (`ProcessErrorHooksService`) |
| App failed to start | `critical` | `crash` | `bootstrap().catch(reportBootstrapFailure)` |
| Unhandled HTTP error (non-`HttpException` or status ≥ 500) | `error` | `http` | `useSystemAlertExceptionFilter(app)` |
| Job failed permanently / queued work dropped after max attempts | `error` | `job` | `reporter.report(...)` at the drop point |
| Endless loop without progress (block parser, stream consumer) | `error` | `stuck-loop` | `ProgressStallMonitor` |

Not alerts: user input errors (4xx), a user's own token rejected (e.g. HiveSigner 401 in auth-api), expected "not found" drops.

## Rules

- Keep `title` stable per failure kind; put ids and values in `lines` / `context`.
- Never put secret values in alerts: credential **names** only (`OPENAI_API_KEY`), no headers, query strings or bodies.
- Report where the failure is decided, next to the existing `logger.error` / `warn` — the log stays.
- The notifications ops sender never reports its own delivery failures (it would loop); it logs them as `error`.

## Wiring a Nest app (required for every new app)

1. `src/constants/system-alerts.ts`: `export const SYSTEM_ALERT_SOURCE = '<nx-project>';`
2. `main.module.ts`: `RedisClientModule.forRootAsync(...)` and `SystemAlertsModule.forRoot({ source: SYSTEM_ALERT_SOURCE })`.
3. `main.ts`: `NestFactory.create(MainModule, { abortOnError: false })` (or `createApplicationContext`), HTTP apps call `useSystemAlertExceptionFilter(app)`, and the file ends with `bootstrap().catch((error: unknown) => reportBootstrapFailure({ source: SYSTEM_ALERT_SOURCE, error, redisUri: process.env['REDIS_URI'] }))`.
4. `database/database.module.ts`: `new PostgresDialect({ pool: withPgPoolAlerts(pool, reporter) })` and `log: kyselyConnectivityAlertLog(reporter)`.
5. Clients that call external APIs with our keys inject `@Optional() @Inject(EXTERNAL_API_ALERTS)`.

CI: `pnpm check:system-alerts-wiring` (steps 2–3). Exempt: `agent-wallet` (runs on user machines).

## Hook points in this repo

| Where | What |
|-------|------|
| `libs/clients` CoinGecko, ExchangeRate, Changelly | key rejected / rate limited (CoinGecko and ExchangeRate only when a key is configured) |
| `apps/query-api` OpenAI, Instacart IDP, Google Places | key rejected / rate limited |
| `apps/knowledge-api` skills refresh | GitHub token rejected; refresh failure (`warn`) |
| `libs/hive-processor`, `libs/hive-engine-processor` | no block for 5 min → `stuck-loop`; a Redis error reading the cursor is re-thrown (no silent rewind to the start block) |
| `apps/chain-indexer` workers (account sync, post sync, object categories, related categories, tag categories) | task failing past max attempts; post sync drops a task whose data Postgres rejects (`Post sync dropped`) |
| `apps/chain-indexer` `HiveMainParser`, `HiveEngineCompositeParser` | operation handler / sub-parser failed and the block moved on without it (`Hive operation dropped`, `Hive Engine block part dropped`) |
| `apps/scheduler` worker | job failed permanently, worker round failed |
| `apps/notifications` stream consumer | reads failing 2 min, batch dropped after retries |
| `apps/stack-watchdog` | compose pull/up failed (`error`), image prune failed (`warn`) |
| `apps/web` `src/instrumentation.ts` | server errors (`onRequestError`) relayed via [query-api ingest](../apps/query-api/spec/system-alerts-ingest.md); Next's malformed `Next-Router-State-Tree` header errors are client input and skipped |
