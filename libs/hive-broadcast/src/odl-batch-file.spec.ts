import {
  buildOdlBatchFileFromOp,
  buildOdlBatchFileJson,
} from './odl-batch-file';
import { buildOdlBatchImportOp } from './odl-operations';
import { buildCustomJsonOp } from './operation-builders';

const EVENTS = [
  {
    action: 'object_create',
    v: 1,
    payload: { object_id: 'obj-1', object_type: 'page' },
  },
];

describe('buildOdlBatchFileJson', () => {
  it('writes author before events', () => {
    const json = buildOdlBatchFileJson({ author: 'alice', events: EVENTS });

    expect(json.startsWith('{"author":"alice","events":')).toBe(true);
    expect(JSON.parse(json)).toEqual({ author: 'alice', events: EVENTS });
  });

  it('rejects an empty author', () => {
    expect(() =>
      buildOdlBatchFileJson({ author: ' ', events: EVENTS }),
    ).toThrow('author is required');
  });
});

describe('buildOdlBatchFileFromOp', () => {
  it('takes the events of the op and its posting signer as author', () => {
    const op = buildCustomJsonOp({
      required_auths: [],
      required_posting_auths: ['bob'],
      id: 'odl-testnet',
      json: JSON.stringify({ events: EVENTS }),
    });

    expect(JSON.parse(buildOdlBatchFileFromOp(op))).toEqual({
      author: 'bob',
      events: EVENTS,
    });
  });

  it('falls back to the active signer', () => {
    const op = buildCustomJsonOp({
      required_auths: ['carol'],
      required_posting_auths: [],
      id: 'odl-testnet',
      json: JSON.stringify({ events: EVENTS }),
    });

    expect(JSON.parse(buildOdlBatchFileFromOp(op)).author).toBe('carol');
  });

  it('rejects an op without events', () => {
    const op = buildOdlBatchImportOp({
      id: 'odl-testnet',
      account: 'alice',
      cid: 'bafy',
    });
    const broken = { ...op, json: '{"other":1}' };

    expect(() => buildOdlBatchFileFromOp(broken)).toThrow('no ODL events');
  });
});
