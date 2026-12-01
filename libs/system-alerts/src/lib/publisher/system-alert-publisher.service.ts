import { Injectable, Logger } from '@nestjs/common';
import { RedisClientFactory } from '@opden-data-layer/clients';
import {
  type SystemAlert,
  SYSTEM_ALERT_STREAM_DATA_FIELD,
  SYSTEM_ALERT_STREAM_KEY,
  SYSTEM_ALERT_STREAM_MAX_LEN,
} from '../contract/system-alert';
import type { SystemAlertSink } from '../reporter/system-alert-sink';

/** Default sink: XADD to the stream read by the notifications ops bot. */
@Injectable()
export class SystemAlertPublisherService implements SystemAlertSink {
  private readonly logger = new Logger(SystemAlertPublisherService.name);

  constructor(private readonly redisFactory: RedisClientFactory) {}

  async publish(alert: SystemAlert): Promise<void> {
    try {
      await this.redisFactory.getClient().xAdd(
        SYSTEM_ALERT_STREAM_KEY,
        { [SYSTEM_ALERT_STREAM_DATA_FIELD]: JSON.stringify(alert) },
        { maxLen: SYSTEM_ALERT_STREAM_MAX_LEN },
      );
    } catch (e) {
      this.logger.error((e as Error).message);
      throw e;
    }
  }

  send(alert: SystemAlert): Promise<void> {
    return this.publish(alert);
  }
}
