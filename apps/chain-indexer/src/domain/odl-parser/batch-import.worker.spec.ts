import { Readable } from 'node:stream';
import type { ConfigService } from '@nestjs/config';
import type { SchedulerRegistry } from '@nestjs/schedule';
import type { IpfsClient } from '@opden-data-layer/clients';
import type { BatchImportQueueRow } from '@opden-data-layer/odl-db-types';
import type { SystemErrorReporter } from '@opden-data-layer/system-alerts';

import type { NotificationEmitterService } from '../notification-adapter/notification-emitter.service';
import type { OdlActionHandler, OdlEventContext } from './odl-action-handler';
import type { BatchImportQueueRepository } from '../../repositories';
import {
  BatchImportWorker,
  batchImportRetryDelaySec,
} from './batch-import.worker';
import {
  BATCH_IMPORT_MAX_ATTEMPTS,
  BATCH_IMPORT_MAX_BYTES,
  BATCH_IMPORT_MAX_EVENTS,
} from '../../constants/batch-import.constants';

jest.mock('../../constants/batch-import.constants', () => ({
  ...jest.requireActual('../../constants/batch-import.constants'),
  BATCH_IMPORT_MAX_EVENTS: 5,
  BATCH_IMPORT_MAX_BYTES: 4096,
  BATCH_IMPORT_AUTHOR_REQUIRED_FROM_BLOCK: 50,
  BATCH_IMPORT_MAX_ATTEMPTS: 3,
}));

type QueueMock = {
  [K in keyof BatchImportQueueRepository]: jest.Mock;
};

function queueMock(rows: BatchImportQueueRow[] = []): QueueMock {
  return {
    enqueue: jest.fn().mockResolvedValue(undefined),
    claimDue: jest.fn().mockResolvedValue(rows),
    saveProgress: jest.fn().mockResolvedValue(undefined),
    finish: jest.fn().mockResolvedValue(undefined),
    scheduleRetry: jest.fn().mockResolvedValue(undefined),
    pruneFinished: jest.fn().mockResolvedValue(0),
  } as unknown as QueueMock;
}

function noopHandler(
  action: string,
  handle = jest.fn().mockResolvedValue(undefined),
): OdlActionHandler {
  return { action, handle };
}

function buildWorker(deps: {
  ipfsClient: IpfsClient;
  notificationEmitter: NotificationEmitterService;
  updateCreateHandler?: OdlActionHandler;
  queue?: QueueMock;
  reporter?: SystemErrorReporter;
}): BatchImportWorker {
  const updateCreate = deps.updateCreateHandler ?? noopHandler('update_create');
  const handlers = [
    noopHandler('object_create'),
    updateCreate,
    noopHandler('update_vote'),
    noopHandler('rank_vote'),
    noopHandler('favorite'),
    noopHandler('ownership'),
    noopHandler('update_user_metadata'),
    noopHandler('channel_create'),
    noopHandler('channel_alias_register'),
    noopHandler('channel_member_add'),
    noopHandler('channel_member_remove'),
    noopHandler('channel_leave'),
    noopHandler('channel_update'),
    noopHandler('message_create'),
    noopHandler('message_update'),
    noopHandler('message_delete'),
    noopHandler('message_context_exclude'),
    noopHandler('post_hide'),
    noopHandler('shop_deselect'),
  ];

  const config = {
    get: jest.fn((_key: string, defaultValue?: unknown) => defaultValue),
  } as unknown as ConfigService;

  return new BatchImportWorker(
    deps.ipfsClient,
    config,
    {} as SchedulerRegistry,
    (deps.queue ?? queueMock()) as unknown as BatchImportQueueRepository,
    deps.notificationEmitter,
    handlers[0]! as never,
    handlers[1]! as never,
    handlers[2]! as never,
    handlers[3]! as never,
    handlers[4]! as never,
    handlers[5]! as never,
    handlers[6]! as never,
    handlers[7]! as never,
    handlers[8]! as never,
    handlers[9]! as never,
    handlers[10]! as never,
    handlers[11]! as never,
    handlers[12]! as never,
    handlers[13]! as never,
    handlers[14]! as never,
    handlers[15]! as never,
    handlers[16]! as never,
    handlers[17]! as never,
    handlers[18]! as never,
    deps.reporter,
  );
}

function updateCreateEvent(
  index: number,
  creator = 'alice',
): Record<string, unknown> {
  return {
    action: 'update_create',
    v: 1,
    payload: {
      object_id: `obj-${index}`,
      update_type: 'name',
      creator,
      value_text: `Title ${index}`,
    },
  };
}

/** Queue row for a `batch_import` signed in `ctx`. */
function rowFor(
  ref: string,
  ctx: OdlEventContext,
  overrides: Partial<BatchImportQueueRow> = {},
): BatchImportQueueRow {
  return {
    id: '1',
    trx_id: ctx.transactionId,
    trx_index: ctx.transactionIndex,
    op_index: ctx.operationIndex,
    event_index: ctx.odlEventIndex,
    block_num: String(ctx.blockNum),
    block_timestamp: ctx.timestamp,
    event_seq: ctx.eventSeq.toString(),
    creator: ctx.creator,
    ref,
    status: 'pending',
    attempts: 1,
    next_attempt_at: '0',
    next_event_index: 0,
    last_error: null,
    enqueued_at: '0',
    finished_at: null,
    ...overrides,
  };
}

/** Batch file as the builders write it; the default author is the test signer `bob`. */
function batchJson(events: unknown[], author: string | null = 'bob'): string {
  return author === null
    ? JSON.stringify({ events })
    : JSON.stringify({ author, events });
}

describe('BatchImportWorker', () => {
  const parentCtx: OdlEventContext = {
    action: 'batch_import',
    creator: 'bob',
    blockNum: 100,
    transactionIndex: 0,
    operationIndex: 0,
    odlEventIndex: 0,
    transactionId: 'trx-batch',
    timestamp: '2026-01-01T00:00:00.000Z',
    eventSeq: BigInt(1),
    eventIdIndexMap: new Map(),
  };

  function notificationEmitterMock(): NotificationEmitterService {
    return {
      odlContext: jest.fn().mockReturnValue({
        blockNum: parentCtx.blockNum,
        trxId: parentCtx.transactionId,
        occurredAt: parentCtx.timestamp,
      }),
      emitWithContext: jest.fn(),
    } as unknown as NotificationEmitterService;
  }

  it('TC-012: replays at most BATCH_IMPORT_MAX_EVENTS child events', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const updateCreateHandler = noopHandler('update_create', handle);
    const notificationEmitter = notificationEmitterMock();
    const events = Array.from({ length: BATCH_IMPORT_MAX_EVENTS + 5 }, (_, i) =>
      updateCreateEvent(i),
    );
    const ipfsClient = {
      cat: jest.fn().mockResolvedValue(Readable.from([batchJson(events)])),
    } as unknown as IpfsClient;

    const worker = buildWorker({
      ipfsClient,
      notificationEmitter,
      updateCreateHandler,
    });

    await worker.processRow(rowFor('bafyCap', parentCtx));

    expect(handle).toHaveBeenCalledTimes(BATCH_IMPORT_MAX_EVENTS);
    expect(notificationEmitter.emitWithContext).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        type: 'batch_import_completed',
        actor: 'bob',
      }),
    );
  });

  it('TC-013: refuses completion when content exceeds byte cap', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const notificationEmitter = notificationEmitterMock();
    const padding = 'x'.repeat(BATCH_IMPORT_MAX_BYTES);
    const oversized = batchJson([updateCreateEvent(0, 'alice')]).replace(
      '"Title 0"',
      `"${padding}"`,
    );
    expect(Buffer.byteLength(oversized, 'utf8')).toBeGreaterThan(
      BATCH_IMPORT_MAX_BYTES,
    );

    const ipfsClient = {
      cat: jest.fn().mockResolvedValue(Readable.from([oversized])),
    } as unknown as IpfsClient;

    const worker = buildWorker({
      ipfsClient,
      notificationEmitter,
      updateCreateHandler: noopHandler('update_create', handle),
    });

    await worker.processRow(rowFor('bafyBig', parentCtx));

    expect(handle).not.toHaveBeenCalled();
    expect(notificationEmitter.emitWithContext).not.toHaveBeenCalled();
  });

  it('TC-014: notifies signer once a batch file is fully replayed', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const notificationEmitter = notificationEmitterMock();
    const events = [updateCreateEvent(0), updateCreateEvent(1)];
    const ipfsClient = {
      cat: jest.fn().mockResolvedValue(Readable.from([batchJson(events)])),
    } as unknown as IpfsClient;

    const worker = buildWorker({
      ipfsClient,
      notificationEmitter,
      updateCreateHandler: noopHandler('update_create', handle),
    });

    await worker.processRow(rowFor('bafyTwo', parentCtx));

    expect(handle).toHaveBeenCalledTimes(2);
    expect(notificationEmitter.emitWithContext).toHaveBeenCalledTimes(1);
    expect(notificationEmitter.emitWithContext).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        type: 'batch_import_completed',
        payload: { cid: 'bafyTwo' },
      }),
    );
  });

  it('TC-017: attributes child events to batch signer, not payload creator', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const updateCreateHandler = noopHandler('update_create', handle);
    const ipfsClient = {
      cat: jest
        .fn()
        .mockResolvedValue(
          Readable.from([batchJson([updateCreateEvent(0, 'alice')])]),
        ),
    } as unknown as IpfsClient;

    const worker = buildWorker({
      ipfsClient,
      notificationEmitter: notificationEmitterMock(),
      updateCreateHandler,
    });

    await worker.processRow(rowFor('bafyChild', parentCtx));

    expect(handle).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ creator: 'bob' }),
    );
  });

  describe('file author', () => {
    async function runBatch(content: string, ctx: OdlEventContext = parentCtx) {
      const handle = jest.fn().mockResolvedValue(undefined);
      const notificationEmitter = notificationEmitterMock();
      const worker = buildWorker({
        ipfsClient: {
          cat: jest.fn().mockResolvedValue(Readable.from([content])),
        } as unknown as IpfsClient,
        notificationEmitter,
        updateCreateHandler: noopHandler('update_create', handle),
      });
      await worker.processRow(rowFor('bafyAuthor', ctx));
      return { handle, notificationEmitter };
    }

    it('applies nothing when another account imports the file', async () => {
      const { handle, notificationEmitter } = await runBatch(
        batchJson([updateCreateEvent(0), updateCreateEvent(1)], 'alice'),
      );

      expect(handle).not.toHaveBeenCalled();
      expect(notificationEmitter.emitWithContext).not.toHaveBeenCalled();
    });

    it('rejects a file without author from the activation block on', async () => {
      const { handle, notificationEmitter } = await runBatch(
        batchJson([updateCreateEvent(0)], null),
      );

      expect(handle).not.toHaveBeenCalled();
      expect(notificationEmitter.emitWithContext).not.toHaveBeenCalled();
    });

    it('replays a file without author from before the activation block as the signer', async () => {
      const { handle } = await runBatch(
        batchJson([updateCreateEvent(0)], null),
        {
          ...parentCtx,
          blockNum: 10,
        },
      );

      expect(handle).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ creator: 'bob' }),
      );
    });

    it('rejects a file whose author follows the events', async () => {
      const content = `{"events":${JSON.stringify([updateCreateEvent(0)])},"author":"bob"}`;
      const { handle } = await runBatch(content);

      expect(handle).not.toHaveBeenCalled();
    });

    it('rejects an author that is not an account name', async () => {
      const { handle } = await runBatch(
        batchJson([updateCreateEvent(0)], 'Bob Smith'),
      );

      expect(handle).not.toHaveBeenCalled();
    });
  });

  it('TC-102: replays every event when count equals the cap', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const events = Array.from({ length: BATCH_IMPORT_MAX_EVENTS }, (_, i) =>
      updateCreateEvent(i),
    );
    const ipfsClient = {
      cat: jest.fn().mockResolvedValue(Readable.from([batchJson(events)])),
    } as unknown as IpfsClient;
    const notificationEmitter = notificationEmitterMock();

    const worker = buildWorker({
      ipfsClient,
      notificationEmitter,
      updateCreateHandler: noopHandler('update_create', handle),
    });

    await worker.processRow(rowFor('bafyExact', parentCtx));

    expect(handle).toHaveBeenCalledTimes(BATCH_IMPORT_MAX_EVENTS);
    expect(notificationEmitter.emitWithContext).toHaveBeenCalled();
  });

  it('TC-103: completes a batch whose content is exactly the byte cap', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const notificationEmitter = notificationEmitterMock();
    const base = batchJson([updateCreateEvent(0)]);
    const padLen = BATCH_IMPORT_MAX_BYTES - Buffer.byteLength(base, 'utf8');
    const padded = `${base.slice(0, -1)}${' '.repeat(padLen)}}`;
    expect(Buffer.byteLength(padded, 'utf8')).toBe(BATCH_IMPORT_MAX_BYTES);

    const ipfsClient = {
      cat: jest.fn().mockResolvedValue(Readable.from([padded])),
    } as unknown as IpfsClient;

    const worker = buildWorker({
      ipfsClient,
      notificationEmitter,
      updateCreateHandler: noopHandler('update_create', handle),
    });

    await worker.processRow(rowFor('bafyBytes', parentCtx));

    expect(handle).toHaveBeenCalledTimes(1);
    expect(notificationEmitter.emitWithContext).toHaveBeenCalled();
  });

  it('TC-104: schedules a retry when the batch file cannot be fetched', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const notificationEmitter = notificationEmitterMock();
    const queue = queueMock();
    const ipfsClient = {
      cat: jest.fn().mockRejectedValue(new Error('not found')),
    } as unknown as IpfsClient;

    const worker = buildWorker({
      ipfsClient,
      notificationEmitter,
      updateCreateHandler: noopHandler('update_create', handle),
      queue,
    });

    await worker.processRow(rowFor('bafyMissing', parentCtx));

    expect(handle).not.toHaveBeenCalled();
    expect(notificationEmitter.emitWithContext).not.toHaveBeenCalled();
    expect(queue.scheduleRetry).toHaveBeenCalledWith(
      '1',
      expect.any(Number),
      expect.stringContaining('not found'),
    );
    expect(queue.finish).not.toHaveBeenCalled();
  });

  it('TC-105: continues replaying siblings after one child handler throws', async () => {
    const handle = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('child failed'))
      .mockResolvedValueOnce(undefined);
    const notificationEmitter = notificationEmitterMock();
    const events = [
      updateCreateEvent(0),
      updateCreateEvent(1),
      updateCreateEvent(2),
    ];
    const ipfsClient = {
      cat: jest.fn().mockResolvedValue(Readable.from([batchJson(events)])),
    } as unknown as IpfsClient;

    const worker = buildWorker({
      ipfsClient,
      notificationEmitter,
      updateCreateHandler: noopHandler('update_create', handle),
    });

    await worker.processRow(rowFor('bafyPartial', parentCtx));

    expect(handle).toHaveBeenCalledTimes(3);
    expect(notificationEmitter.emitWithContext).toHaveBeenCalled();
  });

  it('TC-106: ignores nested batch_import inside a batch file', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const events = [
      {
        action: 'batch_import',
        v: 1,
        payload: { type: 'ipfs', ref: 'bafyNested' },
      },
      updateCreateEvent(0),
    ];
    const ipfsClient = {
      cat: jest.fn().mockResolvedValue(Readable.from([batchJson(events)])),
    } as unknown as IpfsClient;

    const worker = buildWorker({
      ipfsClient,
      notificationEmitter: notificationEmitterMock(),
      updateCreateHandler: noopHandler('update_create', handle),
    });

    await worker.processRow(rowFor('bafyOuter', parentCtx));

    expect(handle).toHaveBeenCalledTimes(1);
  });

  it('TC-107: skips unknown child action and keeps processing the rest', async () => {
    const handle = jest.fn().mockResolvedValue(undefined);
    const events = [
      { action: 'nope', v: 1, payload: {} },
      updateCreateEvent(0),
    ];
    const ipfsClient = {
      cat: jest.fn().mockResolvedValue(Readable.from([batchJson(events)])),
    } as unknown as IpfsClient;

    const worker = buildWorker({
      ipfsClient,
      notificationEmitter: notificationEmitterMock(),
      updateCreateHandler: noopHandler('update_create', handle),
    });

    await worker.processRow(rowFor('bafyUnknown', parentCtx));

    expect(handle).toHaveBeenCalledTimes(1);
  });

  describe('queue', () => {
    function workerWith(
      content: string | Readable,
      queue: QueueMock,
      handle = jest.fn().mockResolvedValue(undefined),
    ) {
      const notificationEmitter = notificationEmitterMock();
      const reporter = { report: jest.fn().mockResolvedValue(undefined) };
      const worker = buildWorker({
        ipfsClient: {
          cat: jest
            .fn()
            .mockResolvedValue(
              typeof content === 'string' ? Readable.from([content]) : content,
            ),
        } as unknown as IpfsClient,
        notificationEmitter,
        updateCreateHandler: noopHandler('update_create', handle),
        queue,
        reporter: reporter as unknown as SystemErrorReporter,
      });
      return { worker, handle, notificationEmitter, reporter };
    }

    it('marks a replayed file done and saves progress after each applied event', async () => {
      const queue = queueMock();
      const { worker } = workerWith(
        batchJson([updateCreateEvent(0), updateCreateEvent(1)]),
        queue,
      );

      await worker.processRow(rowFor('bafyDone', parentCtx));

      expect(queue.saveProgress.mock.calls).toEqual([
        ['1', 1],
        ['1', 2],
      ]);
      expect(queue.finish).toHaveBeenCalledWith(
        '1',
        'done',
        expect.any(Number),
        null,
      );
    });

    it('resumes at next_event_index without applying earlier events again', async () => {
      const queue = queueMock();
      const created = {
        ...updateCreateEvent(0),
        event_id: '11111111-1111-4111-8111-111111111111',
      };
      const { worker, handle } = workerWith(
        batchJson([created, updateCreateEvent(1), updateCreateEvent(2)]),
        queue,
      );

      await worker.processRow(
        rowFor('bafyResume', parentCtx, { next_event_index: 2 }),
      );

      expect(handle).toHaveBeenCalledTimes(1);
      const ctx = handle.mock.calls[0][1] as OdlEventContext;
      expect(ctx.odlEventIndex).toBe(2);
      expect(ctx.eventIdIndexMap.get(created.event_id)).toBe(0);
      expect(queue.finish).toHaveBeenCalledWith(
        '1',
        'done',
        expect.any(Number),
        null,
      );
    });

    it('rejects a file of another author without retrying it', async () => {
      const queue = queueMock();
      const { worker, handle } = workerWith(
        batchJson([updateCreateEvent(0)], 'alice'),
        queue,
      );

      await worker.processRow(rowFor('bafyForeign', parentCtx));

      expect(handle).not.toHaveBeenCalled();
      expect(queue.finish).toHaveBeenCalledWith(
        '1',
        'rejected',
        expect.any(Number),
        'author mismatch',
      );
      expect(queue.scheduleRetry).not.toHaveBeenCalled();
    });

    it('retries a file whose stream breaks mid-way and keeps the progress made', async () => {
      const queue = queueMock();
      const json = batchJson([updateCreateEvent(0), updateCreateEvent(1)]);
      const cut = json.indexOf('},{') + 2;
      // Data is pushed by hand; the stream never asks for more.
      const broken = new Readable({ read: () => undefined });
      broken.push(json.slice(0, cut));
      setImmediate(() => broken.destroy(new Error('socket hang up')));
      const { worker, handle } = workerWith(broken, queue);

      await worker.processRow(rowFor('bafyBroken', parentCtx));

      expect(handle).toHaveBeenCalledTimes(1);
      expect(queue.saveProgress).toHaveBeenCalledWith('1', 1);
      expect(queue.scheduleRetry).toHaveBeenCalledWith(
        '1',
        expect.any(Number),
        expect.stringContaining('socket hang up'),
      );
      expect(queue.finish).not.toHaveBeenCalled();
    });

    it('retries when progress cannot be saved', async () => {
      const queue = queueMock();
      queue.saveProgress.mockRejectedValueOnce(new Error('db down'));
      const { worker } = workerWith(
        batchJson([updateCreateEvent(0), updateCreateEvent(1)]),
        queue,
      );

      await worker.processRow(rowFor('bafyDb', parentCtx));

      expect(queue.scheduleRetry).toHaveBeenCalledWith(
        '1',
        expect.any(Number),
        expect.stringContaining('db down'),
      );
    });

    it('marks the row failed and reports it after the last attempt', async () => {
      const queue = queueMock();
      const reporter = { report: jest.fn().mockResolvedValue(undefined) };
      const worker = buildWorker({
        ipfsClient: {
          cat: jest.fn().mockRejectedValue(new Error('timeout')),
        } as unknown as IpfsClient,
        notificationEmitter: notificationEmitterMock(),
        queue,
        reporter: reporter as unknown as SystemErrorReporter,
      });

      await worker.processRow(
        rowFor('bafyGone', parentCtx, { attempts: BATCH_IMPORT_MAX_ATTEMPTS }),
      );

      expect(queue.finish).toHaveBeenCalledWith(
        '1',
        'failed',
        expect.any(Number),
        expect.stringContaining('timeout'),
      );
      expect(reporter.report).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          title: 'Batch import dropped',
        }),
      );
    });

    it('replays claimed rows in order on a tick and skips a tick while one runs', async () => {
      const rows = [
        rowFor('bafyA', parentCtx, { id: 'a' }),
        rowFor('bafyB', parentCtx, { id: 'b' }),
      ];
      const queue = queueMock(rows);
      const cat = jest
        .fn()
        .mockImplementation(async () => Readable.from([batchJson([])]));
      const worker = buildWorker({
        ipfsClient: { cat } as unknown as IpfsClient,
        notificationEmitter: notificationEmitterMock(),
        queue,
      });

      await Promise.all([worker.tick(), worker.tick()]);

      expect(queue.claimDue).toHaveBeenCalledTimes(1);
      expect(cat.mock.calls.map(([ref]) => ref)).toEqual(['bafyA', 'bafyB']);
      expect(queue.finish.mock.calls.map(([id]) => id)).toEqual(['a', 'b']);
    });
  });

  it('backs off exponentially up to the cap', () => {
    expect(batchImportRetryDelaySec(1)).toBe(30);
    expect(batchImportRetryDelaySec(2)).toBe(60);
    expect(batchImportRetryDelaySec(4)).toBe(240);
    expect(batchImportRetryDelaySec(20)).toBe(3600);
  });
});
