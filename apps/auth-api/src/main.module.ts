import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RedisClientModule } from '@opden-data-layer/clients';
import { ControllersModule } from './controllers';
import { DatabaseModule } from './database';
import { AuthDomainModule } from './domain/auth-domain.module';
import authApiConfig from './config/auth-api.config';
import { SystemAlertsModule } from '@opden-data-layer/system-alerts';
import { SYSTEM_ALERT_SOURCE } from './constants/system-alerts';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/auth-api/.env', '.env'],
      load: [authApiConfig],
    }),
    RedisClientModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('redis.uri', 'redis://localhost:6379'),
      }),
      inject: [ConfigService],
    }),
    SystemAlertsModule.forRoot({ source: SYSTEM_ALERT_SOURCE }),
    DatabaseModule,
    AuthDomainModule,
    ControllersModule,
  ],
})
export class MainModule {}
