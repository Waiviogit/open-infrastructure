import './openapi/registry';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { setupSwagger } from './openapi/setup-swagger';
import { MainModule } from './main.module';
import {
  reportBootstrapFailure,
  useSystemAlertExceptionFilter,
} from '@opden-data-layer/system-alerts';
import { SYSTEM_ALERT_SOURCE } from './constants/system-alerts';

async function bootstrap() {
  const app = await NestFactory.create(MainModule, {
    abortOnError: false,
  });
  useSystemAlertExceptionFilter(app);
  const globalPrefix = 'ipfs-gateway';
  app.setGlobalPrefix(globalPrefix);
  setupSwagger(app);
  const port = process.env.PORT || 7300;
  await app.listen(port);
  Logger.log(
    `Application is running on: http://localhost:${port}/${globalPrefix}`,
  );
  Logger.log(
    `OpenAPI docs: http://localhost:${port}/${globalPrefix}/docs`,
  );
}

bootstrap().catch((error: unknown) =>
  reportBootstrapFailure({
    source: SYSTEM_ALERT_SOURCE,
    error,
    redisUri: process.env['REDIS_URI'],
  }),
);
