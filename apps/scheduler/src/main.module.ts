import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import schedulerConfig from './config/scheduler.config';
import { SchedulerModule } from './scheduler/scheduler.module';
import { SystemAlertsModule } from '@opden-data-layer/system-alerts';
import { SYSTEM_ALERT_SOURCE } from './constants/system-alerts';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/scheduler/.env', '.env'],
      load: [schedulerConfig],
    }),
    SystemAlertsModule.forRoot({ source: SYSTEM_ALERT_SOURCE }),
    ScheduleModule.forRoot(),
    SchedulerModule,
  ],
})
export class MainModule {}
