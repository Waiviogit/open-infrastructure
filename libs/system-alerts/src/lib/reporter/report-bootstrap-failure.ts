import { Logger } from '@nestjs/common';
import { RedisClientFactory } from '@opden-data-layer/clients';
import { SystemAlertPublisherService } from '../publisher/system-alert-publisher.service';
import { buildSystemAlert } from './build-system-alert';
import { readRuntimeContext } from './runtime-context';
import { SystemAlertThrottle } from './system-alert-throttle';
import { SYSTEM_ALERT_FLUSH_TIMEOUT_MS } from './system-alerts.constants';

export interface BootstrapFailure {
  /** Nx project name of the app, e.g. `query-api`. */
  readonly source: string;
  readonly error: unknown;
  /** `process.env.REDIS_URI`; without it the failure is only logged. */
  readonly redisUri: string | undefined;
}

const EXIT_CODE_FAILURE = 1;

function withTimeout(work: Promise<void>, timeoutMs: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

async function publishBootstrapFailure(failure: BootstrapFailure, redisUri: string): Promise<void> {
  const redisFactory = new RedisClientFactory({ uri: redisUri });
  try {
    const alert = buildSystemAlert({
      source: failure.source,
      report: {
        severity: 'critical',
        category: 'crash',
        title: 'App failed to start',
        error: failure.error,
      },
      runtimeContext: readRuntimeContext(),
    });
    const decision = await new SystemAlertThrottle(redisFactory).admit(
      alert.fingerprint ?? alert.title,
    );
    if (decision.send) {
      const repeatCount = decision.repeatCount;
      await new SystemAlertPublisherService(redisFactory).publish(
        repeatCount > 0 ? { ...alert, repeatCount } : alert,
      );
    }
  } finally {
    await redisFactory.onModuleDestroy();
  }
}

/**
 * `main.ts`: `bootstrap().catch((error: unknown) => reportBootstrapFailure({...}))`.
 * Logs the failure, publishes a throttled critical alert (crash loops send one
 * alert per window) and exits with code 1. Apps must create Nest with
 * `abortOnError: false`, otherwise Nest exits before the promise rejects.
 */
export async function reportBootstrapFailure(failure: BootstrapFailure): Promise<never> {
  const logger = new Logger('Bootstrap');
  const error = failure.error;
  logger.error(
    `${failure.source} failed to start: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
  );
  if (failure.redisUri) {
    try {
      await withTimeout(
        publishBootstrapFailure(failure, failure.redisUri),
        SYSTEM_ALERT_FLUSH_TIMEOUT_MS,
      );
    } catch (e) {
      logger.error(`Bootstrap alert not delivered: ${(e as Error).message}`);
    }
  }
  process.exit(EXIT_CODE_FAILURE);
}
