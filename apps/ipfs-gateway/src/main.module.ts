import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { IpfsClientModule, RedisClientModule } from '@opden-data-layer/clients';
import {
  ContentController,
  FilesController,
  NamespacesController,
  UploadController,
  UploadLimitsController,
} from './controllers';
import { GatewayReadService } from './domain/gateway-read.service';
import { ImageProcessorService } from './domain/image-processor.service';
import { MfsInitService } from './domain/mfs-init.service';
import { PinSyncService } from './domain/pin-sync.service';
import ipfsGatewayConfig from './config/ipfs-gateway.config';
import { SystemAlertsModule } from '@opden-data-layer/system-alerts';
import { SYSTEM_ALERT_SOURCE } from './constants/system-alerts';
import { UploadAccessModule } from './upload-access';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/ipfs-gateway/.env', '.env'],
      load: [ipfsGatewayConfig],
    }),
    RedisClientModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('redis.uri', 'redis://localhost:6379'),
      }),
      inject: [ConfigService],
    }),
    SystemAlertsModule.forRoot({ source: SYSTEM_ALERT_SOURCE }),
    ScheduleModule.forRoot(),
    UploadAccessModule,
    IpfsClientModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        apiUrl: config.get<string>('ipfs.apiUrl', 'http://localhost:5001'),
        gatewayUrl: config.get<string | undefined>('ipfs.gatewayUrl'),
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [
    UploadController,
    UploadLimitsController,
    FilesController,
    ContentController,
    NamespacesController,
  ],
  providers: [
    ImageProcessorService,
    MfsInitService,
    PinSyncService,
    GatewayReadService,
  ],
})
export class MainModule {}
