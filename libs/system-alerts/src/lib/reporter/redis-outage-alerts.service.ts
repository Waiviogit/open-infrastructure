import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  RedisClientFactory,
  type RedisConnectionOutage,
} from '@opden-data-layer/clients';
import { SystemErrorReporter } from './system-error-reporter.service';
import { REDIS_OUTAGE_ALERT_MIN_MS } from './system-alerts.constants';

const MS_PER_SECOND = 1000;

/**
 * Alerts can only travel through Redis, so a Redis outage is reported when the
 * connection is ready again (the live error stays in the logs).
 */
@Injectable()
export class RedisOutageAlertsService implements OnModuleInit {
  constructor(
    private readonly redisFactory: RedisClientFactory,
    private readonly reporter: SystemErrorReporter,
  ) {}

  onModuleInit(): void {
    this.redisFactory.onConnectionRestored((outage) => this.onRestored(outage));
  }

  private onRestored(outage: RedisConnectionOutage): void {
    if (outage.downMs < REDIS_OUTAGE_ALERT_MIN_MS) {
      return;
    }
    const seconds = Math.round(outage.downMs / MS_PER_SECOND);
    void this.reporter.report({
      severity: 'critical',
      category: 'infra',
      title: 'Redis was unreachable',
      lines: [
        `Unreachable for ${seconds}s, connection restored.`,
        `Last error: ${outage.lastError}`,
      ],
      context: { db: outage.db, downSeconds: seconds },
    });
  }
}
