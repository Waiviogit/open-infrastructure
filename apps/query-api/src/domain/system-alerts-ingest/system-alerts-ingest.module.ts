import { Module } from '@nestjs/common';
import { SystemAlertsIngestService } from './system-alerts-ingest.service';

@Module({
  providers: [SystemAlertsIngestService],
  exports: [SystemAlertsIngestService],
})
export class SystemAlertsIngestModule {}
