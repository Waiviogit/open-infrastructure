/**
 * Durable batch import queue (docs/apps/chain-indexer/spec/batch-import-queue.md).
 * Needs a throwaway Kubo in IPFS_API_URL (run it with `daemon --offline`, so a missing CID fails at
 * once) and BATCH_IMPORT_INTERVAL_MS=3600000, so the steps drive `BatchImportWorker.tick()` themselves.
 *
 *   node … indexer-harness.ts scenarios/batch-import-queue.scenario.ts queue
 *   PREPARED_FILE=<json with prepared.ops> node … batch-import-queue.scenario.ts replay
 *
 * `replay` indexes the ops a specialist app produced with OslIpfsBatchPreparer (open-data-layer-specialists)
 * and lists the messages that landed in the object channel.
 */
import * as path from 'path';
import { readFileSync } from 'fs';
import { sql } from 'kysely';
import {
  buildObjectCreateEnvelope,
  buildOdlBatchFileJson,
  buildOdlBatchImportOp,
} from '@opden-data-layer/hive-broadcast';
import { IpfsClient } from '@opden-data-layer/clients';

import type { CustomJsonOpLike, Harness, Scenario } from '../indexer-harness';

const ODL_ID = 'odl-testnet';
const REPO = path.resolve(__dirname, '../../../../..');
const { BatchImportWorker } = require(
  `${REPO}/apps/chain-indexer/src/domain/odl-parser/batch-import.worker`,
);

type Worker = { tick(): Promise<void> };

function createEvents(objectId: string, creator: string) {
  return buildObjectCreateEnvelope({
    objectType: 'page',
    objectId,
    creator,
    id: ODL_ID,
    fields: [{ updateType: 'name', value: `Verify ${objectId}` }],
  }).events;
}

async function upload(h: Harness, content: string): Promise<string> {
  const { cid } = await h.get<IpfsClient>(IpfsClient).add(Buffer.from(content, 'utf8'), 'batch.json');
  return cid;
}

/** CID the content will have, without adding it to Kubo. */
async function cidOnly(content: string): Promise<string> {
  const form = new FormData();
  form.append('file', new Blob([content]), 'batch.json');
  const res = await fetch(`${process.env.IPFS_API_URL}/api/v0/add?only-hash=true&pin=false`, {
    method: 'POST',
    body: form,
  });
  return ((await res.json()) as { Hash: string }).Hash;
}

async function tick(h: Harness): Promise<void> {
  await h.get<Worker>(BatchImportWorker).tick();
}

async function queueRow(h: Harness, ref: string) {
  return h.db
    .selectFrom('batch_import_queue')
    .select(['id', 'status', 'attempts', 'next_event_index', 'next_attempt_at', 'last_error'])
    .where('ref', '=', ref)
    .executeTakeFirst();
}

/** Makes a pending row due now (stands in for the backoff delay). */
async function makeDue(h: Harness, ref: string, patch: { next_event_index?: number; status?: 'pending' } = {}) {
  await h.db
    .updateTable('batch_import_queue')
    .set({ ...patch, next_attempt_at: Math.floor(Date.now() / 1000), finished_at: null })
    .where('ref', '=', ref)
    .execute();
}

async function objectCounts(h: Harness, objectIds: string[]) {
  const objects = await h.db
    .selectFrom('objects_core')
    .select('object_id')
    .where('object_id', 'in', objectIds)
    .execute();
  const updates = await h.db
    .selectFrom('object_updates')
    .select(['object_id', sql<number>`count(*)::int`.as('n')])
    .where('object_id', 'in', objectIds)
    .groupBy('object_id')
    .execute();
  return Object.fromEntries(
    objectIds.map((id) => [
      id,
      {
        exists: objects.some((o) => o.object_id === id),
        updates: updates.find((u) => u.object_id === id)?.n ?? 0,
      },
    ]),
  );
}

function check(label: string, pass: boolean, got: unknown): void {
  console.log(`${pass ? 'PASS' : 'FAIL'} ${label}: ${JSON.stringify(got)}`);
  if (!pass) {
    process.exitCode = 1;
  }
}

async function importAs(h: Harness, signer: string, cid: string): Promise<void> {
  await h.hiveBlock([buildOdlBatchImportOp({ id: ODL_ID, account: signer, cid })]);
}

const scenario: Scenario = {
  async queue(h) {
    const suffix = Date.now().toString(36);

    // 1. File in Kubo: queued while the block is parsed, replayed by the worker, notification sent.
    const okId = `verify-queue-ok-${suffix}`;
    const okCid = await upload(h, buildOdlBatchFileJson({ author: 'alice', events: createEvents(okId, 'alice') }));
    await importAs(h, 'alice', okCid);
    check('queued after the block, before the worker runs', (await queueRow(h, okCid))?.status === 'pending', await queueRow(h, okCid));
    await tick(h);
    const okRow = await queueRow(h, okCid);
    const okObjects = await objectCounts(h, [okId]);
    check('file in Kubo → done, object created', okRow?.status === 'done' && okObjects[okId].exists, { okRow, okObjects });
    const completed = (await h.notifications()).filter(
      (n) => n.type === 'batch_import_completed' && JSON.stringify(n.payload).includes(okCid),
    );
    check('batch_import_completed notification', completed.length === 1, completed);

    // 2. CID not in Kubo yet: stays pending with a retry time; once the file is added it completes.
    const lateId = `verify-queue-late-${suffix}`;
    const lateFile = buildOdlBatchFileJson({ author: 'alice', events: createEvents(lateId, 'alice') });
    const lateCid = await cidOnly(lateFile);
    await importAs(h, 'alice', lateCid);
    await tick(h);
    const waiting = await queueRow(h, lateCid);
    const nowSec = Math.floor(Date.now() / 1000);
    check(
      'missing CID → pending, attempt 1, retry in ~30 s',
      waiting?.status === 'pending' &&
        waiting.attempts === 1 &&
        Number(waiting.next_attempt_at) - nowSec >= 25 &&
        Boolean(waiting.last_error),
      waiting,
    );
    await tick(h);
    check('not retried before it is due', (await queueRow(h, lateCid))?.attempts === 1, await queueRow(h, lateCid));
    await upload(h, lateFile);
    await makeDue(h, lateCid);
    await tick(h);
    const lateRow = await queueRow(h, lateCid);
    check(
      'file added → done on the next attempt',
      lateRow?.status === 'done' && lateRow.attempts === 2 && (await objectCounts(h, [lateId]))[lateId].exists,
      lateRow,
    );

    // 3. Resume: progress says the first object's events were applied before a crash.
    const [a, b, c] = ['a', 'b', 'c'].map((x) => `verify-queue-resume-${x}-${suffix}`);
    const eventsA = createEvents(a, 'alice');
    const eventsB = createEvents(b, 'alice');
    const resumeCid = await upload(
      h,
      buildOdlBatchFileJson({
        author: 'alice',
        events: [...eventsA, ...eventsB, ...createEvents(c, 'alice')],
      }),
    );
    await importAs(h, 'alice', resumeCid);
    await makeDue(h, resumeCid, { next_event_index: eventsA.length });
    await tick(h);
    const resumed = await objectCounts(h, [a, b, c]);
    check(
      `resume at event ${eventsA.length}: events before it are skipped`,
      !resumed[a].exists && resumed[b].exists && resumed[c].exists,
      resumed,
    );
    // Crash after the last event of b was applied but before its progress was saved: replayed once more.
    await makeDue(h, resumeCid, { status: 'pending', next_event_index: eventsA.length + eventsB.length - 1 });
    await tick(h);
    const again = await objectCounts(h, [a, b, c]);
    check(
      'replaying an applied event adds no duplicate',
      (await queueRow(h, resumeCid))?.status === 'done' && JSON.stringify(again) === JSON.stringify(resumed),
      again,
    );

    // 4. Someone else's file: rejected for good, nothing created.
    const foreignId = `verify-queue-foreign-${suffix}`;
    const foreignCid = await upload(
      h,
      buildOdlBatchFileJson({ author: 'alice', events: createEvents(foreignId, 'alice') }),
    );
    await importAs(h, 'bob', foreignCid);
    await tick(h);
    const foreign = await queueRow(h, foreignCid);
    check(
      "bob imports alice's file → rejected",
      foreign?.status === 'rejected' && !(await objectCounts(h, [foreignId]))[foreignId].exists,
      foreign,
    );
  },

  async replay(h) {
    const file = process.env.PREPARED_FILE;
    if (!file) {
      throw new Error('PREPARED_FILE is required');
    }
    const prepared = JSON.parse(readFileSync(file, 'utf8')) as {
      service: string;
      objectId: string;
      prepared: { ops: CustomJsonOpLike[] };
    };
    const { service, objectId } = prepared;

    const envelope = buildObjectCreateEnvelope({
      objectType: 'page',
      objectId,
      creator: 'alice',
      id: ODL_ID,
      fields: [{ updateType: 'name', value: `Verify ${objectId}` }],
    });
    await h.hiveBlock([
      { id: ODL_ID, json: JSON.stringify(envelope), required_auths: [], required_posting_auths: ['alice'] },
    ]);

    await h.hiveBlock(prepared.prepared.ops);
    await tick(h);

    const rows = await h.db
      .selectFrom('batch_import_queue')
      .select(['ref', 'creator', 'status', 'attempts', 'last_error'])
      .where('creator', '=', service)
      .orderBy('id', 'desc')
      .limit(1)
      .execute();
    h.log('queue row', rows);
    const channel = await h.db
      .selectFrom('channels')
      .select(['channel_id', 'kind', 'creator', 'object_id'])
      .where('object_id', '=', objectId)
      .execute();
    h.log('object channel', channel);
    const messages = await h.db
      .selectFrom('messages')
      .innerJoin('channels', 'channels.channel_id', 'messages.channel_id')
      .select(['messages.message_id', 'messages.author'])
      .where('channels.object_id', '=', objectId)
      .orderBy('messages.message_id')
      .execute();
    h.log('messages', messages);
    check(
      `${service}'s file → channel + 12 messages authored by ${service}`,
      channel.length === 1 && messages.length === 12 && messages.every((m) => m.author === service),
      { channels: channel.length, messages: messages.length },
    );
  },
};

export default scenario;
