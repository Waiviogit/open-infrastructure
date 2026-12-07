import {
  ipfsUploadLimitError,
  ipfsUploadLimitMessageKey,
} from './ipfs-upload-limit';

function response(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('ipfsUploadLimitError', () => {
  it('maps the gateway 429 codes', async () => {
    await expect(
      ipfsUploadLimitError(response(429, { code: 'RATE_LIMIT_EXCEEDED' })),
    ).resolves.toBe('rate_limited');
    await expect(
      ipfsUploadLimitError(response(429, { code: 'QUOTA_EXCEEDED' })),
    ).resolves.toBe('upload_quota_exceeded');
  });

  it('treats a 429 without a readable body as the minute limit', async () => {
    await expect(
      ipfsUploadLimitError(new Response('nope', { status: 429 })),
    ).resolves.toBe('rate_limited');
  });

  it('ignores other statuses', async () => {
    await expect(ipfsUploadLimitError(response(500, {}))).resolves.toBeNull();
    await expect(ipfsUploadLimitError(response(401, {}))).resolves.toBeNull();
  });
});

describe('ipfsUploadLimitMessageKey', () => {
  it('has a message only for limit errors', () => {
    expect(ipfsUploadLimitMessageKey('rate_limited')).toBe(
      'ipfs_upload_rate_limited',
    );
    expect(ipfsUploadLimitMessageKey('upload_quota_exceeded')).toBe(
      'ipfs_upload_quota_exceeded',
    );
    expect(ipfsUploadLimitMessageKey('upload_failed')).toBeNull();
    expect(ipfsUploadLimitMessageKey(undefined)).toBeNull();
  });
});
