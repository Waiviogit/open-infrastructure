/**
 * IPFS batch file authorship (docs/spec/ipfs-batch-authorship.md): a `batch_import` applies a
 * file only when its `author` signed the transaction. Needs a throwaway Kubo in IPFS_API_URL.
 *
 *   node … indexer-harness.ts scenarios/ipfs-batch-author.scenario.ts run
 */
import {
  buildObjectCreateEnvelope,
  buildOdlBatchFileJson,
  buildOdlBatchImportOp,
} from '@opden-data-layer/hive-broadcast';
import { IpfsClient } from '@opden-data-layer/clients';

import type { Harness, Scenario } from '../indexer-harness';

const ODL_ID = 'odl-testnet';
/** Same value as BATCH_IMPORT_AUTHOR_REQUIRED_FROM_BLOCK in chain-indexer constants. */
const ACTIVATION_BLOCK = 112_600_000;
const LEGACY_BLOCK = 50_000_000;
const WAIT_MS = 6_000;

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

async function importAs(h: Harness, signer: string, cid: string, blockNum?: number): Promise<void> {
  const op = buildOdlBatchImportOp({ id: ODL_ID, account: signer, cid });
  await h.hiveBlock([op], blockNum ? { blockNum } : undefined);
}

/** Waits for the async batch worker; returns the object row or null. */
async function objectAfterImport(h: Harness, objectId: string) {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const row = await h.db
      .selectFrom('objects_core')
      .select(['object_id', 'creator'])
      .where('object_id', '=', objectId)
      .executeTakeFirst();
    if (row || Date.now() > deadline) {
      return row ?? null;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
}

function report(label: string, expected: string, row: { creator: string } | null): void {
  const got = row ? `created by @${row.creator}` : 'not created';
  const pass = expected === got;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${label}: ${got} (expected: ${expected})`);
  if (!pass) {
    process.exitCode = 1;
  }
}

const scenario: Scenario = {
  async run(h) {
    const suffix = Date.now().toString(36);

    const stolen = `verify-author-a-${suffix}`;
    const aliceFile = buildOdlBatchFileJson({ author: 'alice', events: createEvents(stolen, 'alice') });
    const aliceCid = await upload(h, aliceFile);
    console.log(`alice file ${aliceCid}: ${aliceFile.slice(0, 40)}…`);

    await importAs(h, 'bob', aliceCid);
    report("bob imports alice's CID", 'not created', await objectAfterImport(h, stolen));

    await importAs(h, 'alice', aliceCid);
    report('alice imports her own CID', 'created by @alice', await objectAfterImport(h, stolen));

    const missing = `verify-author-c-${suffix}`;
    const noAuthorCid = await upload(h, JSON.stringify({ events: createEvents(missing, 'alice') }));
    await importAs(h, 'alice', noAuthorCid, ACTIVATION_BLOCK);
    report('file without author at the activation block', 'not created', await objectAfterImport(h, missing));

    const legacy = `verify-author-d-${suffix}`;
    const legacyCid = await upload(h, JSON.stringify({ events: createEvents(legacy, 'alice') }));
    await importAs(h, 'alice', legacyCid, LEGACY_BLOCK);
    report('file without author before activation', 'created by @alice', await objectAfterImport(h, legacy));

    const late = `verify-author-e-${suffix}`;
    const lateCid = await upload(
      h,
      `{"events":${JSON.stringify(createEvents(late, 'alice'))},"author":"alice"}`,
    );
    await importAs(h, 'alice', lateCid, ACTIVATION_BLOCK);
    report('author after events', 'not created', await objectAfterImport(h, late));
  },
};

export default scenario;
