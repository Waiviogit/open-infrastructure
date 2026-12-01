import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MainModule } from './main.module';
import {
  reportBootstrapFailure,
} from '@opden-data-layer/system-alerts';
import { SYSTEM_ALERT_SOURCE } from './constants/system-alerts';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(MainModule, {
    abortOnError: false,
    logger: ['log', 'error', 'warn'],
  });

  process.on('SIGINT', () => {
    void app.close().then(() => process.exit(0));
  });

  process.on('SIGTERM', () => {
    void app.close().then(() => process.exit(0));
  });

  Logger.log('stack-watchdog running (compose pull/up on cron)');
}

bootstrap().catch((error: unknown) =>
  reportBootstrapFailure({
    source: SYSTEM_ALERT_SOURCE,
    error,
    redisUri: process.env['REDIS_URI'],
  }),
);
