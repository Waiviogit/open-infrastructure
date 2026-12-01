import type { ConfigService } from '@nestjs/config';
import type {
  RedisClientFactory,
  RedisClientInterface,
  RedisStreamEntry,
} from '@opden-data-layer/clients';
import {
  SYSTEM_ALERT_CONSUMER_GROUP,
  SYSTEM_ALERT_STREAM_DATA_FIELD,
  SYSTEM_ALERT_STREAM_KEY,
} from '@opden-data-layer/system-alerts';
import type { OpsTelegramSubscribersRepository } from '../repositories/ops-telegram-subscribers.repository';
import type { TelegramApiClient } from '../telegram/telegram-api.client';
import { TelegramOpsSenderService } from './telegram-ops-sender.service';

const alertEntry = (id: string): RedisStreamEntry => ({
  id,
  fields: {
    [SYSTEM_ALERT_STREAM_DATA_FIELD]: JSON.stringify({
      source: 'query-api',
      severity: 'critical',
      category: 'external-api',
      title: 'openai: credential rejected (HTTP 401)',
      lines: [],
      occurredAt: '2026-12-01T10:00:00.000Z',
      error: { name: 'Error', message: 'Unauthorized', stack: 'Error\n    at x' },
    }),
  },
});

describe('TelegramOpsSenderService', () => {
  function setup(sendResult: { ok: boolean; errorCode?: number }) {
    const redis = {
      trySetNx: jest.fn().mockResolvedValue(true),
      del: jest.fn().mockResolvedValue(undefined),
      xAck: jest.fn().mockResolvedValue(1),
      xAutoClaim: jest
        .fn()
        .mockResolvedValue({ nextStart: '0-0', entries: [alertEntry('1-0')] }),
      xReadGroup: jest.fn().mockResolvedValue([]),
    };
    const api = {
      isConfigured: () => true,
      sendMessage: jest.fn().mockResolvedValue(sendResult),
    };
    const subscribers = { findAllChatIds: jest.fn().mockResolvedValue(['42']) };
    const service = new TelegramOpsSenderService(
      { get: () => 1000 } as unknown as ConfigService,
      {
        getClient: () => redis as unknown as RedisClientInterface,
      } as unknown as RedisClientFactory,
      api as unknown as TelegramApiClient,
      subscribers as unknown as OpsTelegramSubscribersRepository,
    );
    const internals = service as unknown as {
      running: boolean;
      reclaimPendingIfDue(): Promise<void>;
    };
    internals.running = true;
    return { redis, api, reclaim: () => internals.reclaimPendingIfDue() };
  }

  it('retries pending alerts as Telegram HTML and acks them once delivered', async () => {
    const { redis, api, reclaim } = setup({ ok: true });
    await reclaim();
    expect(redis.xAutoClaim).toHaveBeenCalledWith(
      SYSTEM_ALERT_STREAM_KEY,
      SYSTEM_ALERT_CONSUMER_GROUP,
      expect.any(String),
      expect.any(Number),
      '0-0',
      expect.any(Number),
    );
    const [chatId, text, options] = api.sendMessage.mock.calls[0];
    expect(chatId).toBe('42');
    expect(text).toContain('<b>CRITICAL</b> · query-api · external-api');
    expect(text).toContain('<pre>');
    expect(options).toEqual({ parseMode: 'HTML' });
    expect(redis.xAck).toHaveBeenCalledWith(
      SYSTEM_ALERT_STREAM_KEY,
      SYSTEM_ALERT_CONSUMER_GROUP,
      '1-0',
    );
  });

  it('leaves the alert pending on a Telegram 5xx so the next reclaim retries it', async () => {
    const { redis, reclaim } = setup({ ok: false, errorCode: 502 });
    await reclaim();
    expect(redis.xAck).not.toHaveBeenCalled();
    expect(redis.del).toHaveBeenCalled();
  });
});
