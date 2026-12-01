import type { SystemAlert } from '../contract/system-alert';

/**
 * Where alerts go. The reporter only knows this port; the default binding is the
 * Redis stream read by the notifications ops Telegram bot.
 */
export interface SystemAlertSink {
  send(alert: SystemAlert): Promise<void>;
}
