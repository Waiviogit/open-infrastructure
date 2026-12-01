import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { KnowledgeBootstrapModule } from './bootstrap/knowledge-bootstrap.module';
import knowledgeApiConfig from './config/knowledge-api.config';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { McpModule } from './mcp/mcp.module';
import { SystemAlertsModule } from '@opden-data-layer/system-alerts';
import { SYSTEM_ALERT_SOURCE } from './constants/system-alerts';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/knowledge-api/.env', '.env'],
      load: [knowledgeApiConfig],
    }),
    SystemAlertsModule.forRoot({ source: SYSTEM_ALERT_SOURCE }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    KnowledgeBootstrapModule,
    HealthModule,
    McpModule,
  ],
})
export class MainModule {}
