/**
 * Index operations the web signed in a browser run, as if they were broadcast.
 * A Playwright stub of `window.hive_keychain.requestBroadcast` writes Keychain wire ops
 * (`[['custom_json', {...}], …]`) to the JSON file named by `REPLAY_OPS_FILE`, then runs:
 *   node … indexer-harness.ts scenarios/replay-ops.scenario.ts replay
 * Only `custom_json` ops are supported. All ops go into one transaction, as Keychain broadcasts them.
 */
import { readFileSync } from 'node:fs';

import type { CustomJsonOpLike, Scenario } from '../indexer-harness';

type WireOp = [string, Record<string, unknown>];

function toCustomJson(op: WireOp): CustomJsonOpLike {
  const [type, body] = op;
  if (type !== 'custom_json') {
    throw new Error(`replay-ops: unsupported op type ${type}`);
  }
  return {
    id: String(body.id),
    json: String(body.json),
    required_auths: (body.required_auths as string[]) ?? [],
    required_posting_auths: (body.required_posting_auths as string[]) ?? [],
  };
}

const scenario: Scenario = {
  async replay(h) {
    const file = process.env.REPLAY_OPS_FILE;
    if (!file) {
      throw new Error('replay-ops: set REPLAY_OPS_FILE');
    }
    const ops = (JSON.parse(readFileSync(file, 'utf8')) as WireOp[]).map(toCustomJson);
    const block = await h.hiveBlock(ops, { oneTx: true });
    console.log(`replayed ${ops.length} op(s) in block ${block}`);
  },
};

export default scenario;
