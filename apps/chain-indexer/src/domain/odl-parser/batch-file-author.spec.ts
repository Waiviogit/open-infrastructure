import streamJson from 'stream-json';

import {
  BatchFileAuthorReader,
  checkBatchFileAuthor,
  isBatchFileAccepted,
  type BatchFileAuthor,
  type JsonToken,
} from './batch-file-author';

const REQUIRED_FROM_BLOCK = 1000;

function tokensOf(json: string): Promise<JsonToken[]> {
  const parser = streamJson();
  const tokens: JsonToken[] = [];
  return new Promise((resolve, reject) => {
    parser.on('data', (token: JsonToken) => tokens.push(token));
    parser.on('end', () => resolve(tokens));
    parser.on('error', reject);
    parser.end(json);
  });
}

/** What the reader reports at the top-level `events` key; `undefined` when never reached. */
async function readAuthor(json: string): Promise<BatchFileAuthor | undefined> {
  const reader = new BatchFileAuthorReader();
  const reported: BatchFileAuthor[] = [];
  for (const token of await tokensOf(json)) {
    const author = reader.observe(token);
    if (author) {
      reported.push(author);
    }
  }
  expect(reported.length).toBeLessThanOrEqual(1);
  return reported[0];
}

describe('BatchFileAuthorReader', () => {
  it('reads author written before events', async () => {
    await expect(
      readAuthor('{"author":"alice","events":[{"a":1}]}'),
    ).resolves.toEqual({
      kind: 'value',
      value: 'alice',
    });
  });

  it('treats an author after events as absent', async () => {
    await expect(readAuthor('{"events":[],"author":"alice"}')).resolves.toEqual(
      {
        kind: 'absent',
      },
    );
  });

  it('ignores author keys nested inside other values', async () => {
    await expect(
      readAuthor(
        '{"meta":{"author":"bob"},"events":[{"payload":{"author":"carol"}}]}',
      ),
    ).resolves.toEqual({ kind: 'absent' });
  });

  it('marks a non-string author invalid', async () => {
    await expect(
      readAuthor('{"author":{"name":"alice"},"events":[]}'),
    ).resolves.toEqual({
      kind: 'invalid',
    });
    await expect(readAuthor('{"author":null,"events":[]}')).resolves.toEqual({
      kind: 'invalid',
    });
  });

  it('marks a repeated author key invalid', async () => {
    await expect(
      readAuthor('{"author":"bob","author":"alice","events":[]}'),
    ).resolves.toEqual({ kind: 'invalid' });
  });

  it('reports nothing for a file without events', async () => {
    await expect(readAuthor('{"author":"alice"}')).resolves.toBeUndefined();
  });
});

describe('checkBatchFileAuthor', () => {
  const check = (author: BatchFileAuthor, blockNum = REQUIRED_FROM_BLOCK) =>
    checkBatchFileAuthor({
      author,
      signer: 'alice',
      blockNum,
      requiredFromBlock: REQUIRED_FROM_BLOCK,
    });

  it('accepts the signer as author', () => {
    expect(check({ kind: 'value', value: 'alice' })).toBe('ok');
  });

  it('rejects a file authored by another account', () => {
    expect(check({ kind: 'value', value: 'bob' })).toBe('mismatch');
  });

  it('rejects an author that is not a Hive account name', () => {
    expect(check({ kind: 'value', value: 'Alice!' })).toBe('invalid');
    expect(check({ kind: 'invalid' })).toBe('invalid');
  });

  it('replays an author-less file only before the activation block', () => {
    expect(check({ kind: 'absent' }, REQUIRED_FROM_BLOCK - 1)).toBe('legacy');
    expect(check({ kind: 'absent' }, REQUIRED_FROM_BLOCK)).toBe('missing');
  });

  it('rejects a foreign author before the activation block too', () => {
    expect(
      check({ kind: 'value', value: 'bob' }, REQUIRED_FROM_BLOCK - 1),
    ).toBe('mismatch');
  });

  it('accepts only ok and legacy', () => {
    expect(
      ['ok', 'legacy', 'missing', 'invalid', 'mismatch'].filter((v) =>
        isBatchFileAccepted(v as never),
      ),
    ).toEqual(['ok', 'legacy']);
  });
});
