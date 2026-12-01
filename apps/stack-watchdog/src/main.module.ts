import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RedisClientModule } from '@opden-data-layer/clients';
import { ScheduleModule } from '@nestjs/schedule';
import stackWatchdogConfig from './config/stack-watchdog.config';
import { StackWatchdogModule } from './stack-watchdog/stack-watchdog.module';
import { SystemAlertsModule } from '@opden-data-layer/system-alerts';
import { SYSTEM_ALERT_SOURCE } from './constants/system-alerts';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/stack-watchdog/.env', '.env'],
      load: [stackWatchdogConfig],
    }),
    RedisClientModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('stackWatchdog.redisUri', 'redis://localhost:6379'),
      }),
      inject: [ConfigService],
    }),
    SystemAlertsModule.forRoot({ source: SYSTEM_ALERT_SOURCE }),
    ScheduleModule.forRoot(),
    StackWatchdogModule,
  ],
})
export class MainModule {}
