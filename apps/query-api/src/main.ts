import './openapi/registry';
import { Logger, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { setupSwagger } from './openapi/setup-swagger';
import { MainModule } from './main.module';
import {
  reportBootstrapFailure,
  useSystemAlertExceptionFilter,
} from '@opden-data-layer/system-alerts';
import { SYSTEM_ALERT_SOURCE } from './constants/system-alerts';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(MainModule, {
    abortOnError: false,
  });
  useSystemAlertExceptionFilter(app);
  const config = app.get(ConfigService);
  app.set('trust proxy', config.get<number>('http.trustProxy', 0));
  const globalPrefix = 'query';
  app.setGlobalPrefix(globalPrefix);
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  app.enableCors({
    origin: true,
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept-Language',
      'X-Locale',
      'X-Governance-Object-Id',
      'X-Governance-Admin',
      'X-Viewer',
      'X-API-Key',
    ],
    exposedHeaders: [
      'RateLimit-Limit',
      'RateLimit-Remaining',
      'RateLimit-Reset',
      'Retry-After',
    ],
  });
  setupSwagger(app);
  const port = process.env.PORT || 7000;
  await app.listen(port);
  Logger.log(
    `Application is running on: http://localhost:${port}/${globalPrefix}/v1`,
  );
  Logger.log(
    `OpenAPI docs: http://localhost:${port}/${globalPrefix}/v1/docs`,
  );
  Logger.log(`MCP endpoint: http://localhost:${port}/${globalPrefix}/mcp`);
}

bootstrap().catch((error: unknown) =>
  reportBootstrapFailure({
    source: SYSTEM_ALERT_SOURCE,
    error,
    redisUri: process.env['REDIS_URI'],
  }),
);
