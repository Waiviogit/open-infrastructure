# system-alerts

Operator error monitoring for every app: alert contract, `SystemErrorReporter` (throttled, never throws), `SystemAlertsModule`, HTTP exception filter, process crash hooks, Postgres/Redis alerts, `ProgressStallMonitor`, and the indexer health checks. Alerts go to a Redis stream read by the notifications ops Telegram bot.

## Commands

```bash
pnpm nx run system-alerts:typecheck
pnpm nx test system-alerts
```

## Docs

- Transport: [`docs/spec/system-alerts.md`](../../docs/spec/system-alerts.md)
- What to report and app wiring: [`docs/spec/system-alerts-reporting.md`](../../docs/spec/system-alerts-reporting.md)
- Scheduler producer: [`docs/apps/scheduler/spec/system-health.md`](../../docs/apps/scheduler/spec/system-health.md)
- Notifications consumer: [`docs/apps/notifications/spec/telegram-ops-bot.md`](../../docs/apps/notifications/spec/telegram-ops-bot.md)

Producers use `SystemErrorReporter`; the notifications consumer validates with `systemAlertSchema` and renders via `renderSystemAlertHtml`.
