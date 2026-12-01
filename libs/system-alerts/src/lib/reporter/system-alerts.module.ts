import { type DynamicModule, Module } from '@nestjs/common';
import { EXTERNAL_API_ALERTS } from '@opden-data-layer/clients';
import { SystemAlertPublisherService } from '../publisher/system-alert-publisher.service';
import { ExternalApiAlertsAdapter } from './external-api-alerts.adapter';
import { ProcessErrorHooksService } from './process-error-hooks.service';
import { RedisOutageAlertsService } from './redis-outage-alerts.service';
import { SystemAlertThrottle } from './system-alert-throttle';
import { SystemErrorReporter } from './system-error-reporter.service';
import {
  SYSTEM_ALERT_SINK,
  SYSTEM_ALERTS_OPTIONS,
  type SystemAlertsModuleOptions,
} from './system-alerts.constants';

/**
 * Error monitoring for a Nest app. Every app imports it once in its main module:
 * `SystemAlertsModule.forRoot({ source: '<nx-project>' })`. The host must
 * register `RedisClientModule`. Provides {@link SystemErrorReporter}, the
 * clients-lib `EXTERNAL_API_ALERTS` port, process crash hooks and Redis outage alerts.
 * @see docs/spec/system-alerts.md
 */
@Module({})
export class SystemAlertsModule {
  static forRoot(options: SystemAlertsModuleOptions): DynamicModule {
    return {
      module: SystemAlertsModule,
      global: true,
      providers: [
        { provide: SYSTEM_ALERTS_OPTIONS, useValue: options },
        SystemAlertPublisherService,
        { provide: SYSTEM_ALERT_SINK, useExisting: SystemAlertPublisherService },
        SystemAlertThrottle,
        SystemErrorReporter,
        ProcessErrorHooksService,
        RedisOutageAlertsService,
        { provide: EXTERNAL_API_ALERTS, useClass: ExternalApiAlertsAdapter },
      ],
      exports: [SystemErrorReporter, SystemAlertPublisherService, EXTERNAL_API_ALERTS],
    };
  }
}
