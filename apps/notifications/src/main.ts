import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { WsAdapter } from '@nestjs/platform-ws';
import { ConfigService } from '@nestjs/config';
import { NOTIFICATIONS_WS_PATH } from './constants/ws.constants';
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
  app.useWebSocketAdapter(new WsAdapter(app));
  const config = app.get(ConfigService);
  const port = config.get<number>('port') ?? 7200;
  await app.listen(port);
  Logger.log(
    `notifications WebSocket path: ws://localhost:${port}${NOTIFICATIONS_WS_PATH}`,
    'Bootstrap',
  );
}

bootstrap().catch((error: unknown) =>
  reportBootstrapFailure({
    source: SYSTEM_ALERT_SOURCE,
    error,
    redisUri: process.env['REDIS_URI'],
  }),
);
