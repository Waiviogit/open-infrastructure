import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SystemErrorReporter } from '@opden-data-layer/system-alerts';
import { AppsStackSyncService } from './apps-stack-sync.service';
import { DockerImagePruneService } from './docker-image-prune.service';
import { DOCKER_IMAGE_PRUNE_CRON } from './stack-watchdog.constants';

@Injectable()
export class StackWatchdogCronService {
  private readonly logger = new Logger(StackWatchdogCronService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly sync: AppsStackSyncService,
    private readonly imagePrune: DockerImagePruneService,
    private readonly reporter: SystemErrorReporter,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async onCron(): Promise<void> {
    const enabled = this.config.get<boolean>('stackWatchdog.enabled');
    if (!enabled) {
      return;
    }

    try {
      await this.sync.syncOnce();
    } catch (error) {
      this.logger.warn(
        'Stack sync failed — will retry on next cron tick',
      );
      void this.reporter.report({
        severity: 'error',
        category: 'job',
        title: 'Stack sync failed (docker compose pull/up)',
        lines: ['New images are not being deployed; retrying every 5 minutes.'],
        error,
      });
    }
  }

  @Cron(DOCKER_IMAGE_PRUNE_CRON)
  async onDailyImagePrune(): Promise<void> {
    const enabled = this.config.get<boolean>('stackWatchdog.enabled');
    if (!enabled) {
      return;
    }

    try {
      await this.imagePrune.pruneUnusedImagesOnce();
    } catch (error) {
      this.logger.warn(
        'Docker image prune failed — will retry on next scheduled run',
      );
      void this.reporter.report({
        severity: 'warn',
        category: 'job',
        title: 'Docker image prune failed',
        error,
      });
    }
  }
}
