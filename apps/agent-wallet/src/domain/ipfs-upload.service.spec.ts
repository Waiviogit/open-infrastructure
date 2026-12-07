import { readFile, stat } from 'node:fs/promises';

import type { ConfigService } from '@nestjs/config';

import {
  IPFS_UPLOAD_FILE_MAX_BYTES,
  IPFS_UPLOAD_MAX_BYTES,
} from '../constants/ipfs-upload';
import { IpfsGatewayAuthService } from './ipfs-gateway-auth.service';
import { IpfsUploadService } from './ipfs-upload.service';
import type { WaivioAuthSessionService } from './waivio-auth-session.service';

jest.mock('node:fs/promises', () => ({
  stat: jest.fn(),
  readFile: jest.fn(),
}));

describe('IpfsUploadService', () => {
  const settings: Record<string, unknown> = {
    waivioApiOrigin: 'https://waiviodev.com',
    webOrigin: 'https://waivio.test',
    defaultAccount: 'alice',
    accounts: [
      { account: 'alice', keys: { posting: '5Ja' } },
      { account: 'bob', keys: { posting: '5Jb' }, apiKey: 'opin_sk_bob' },
    ],
  };
  const config = {
    get: jest.fn((key: string) => settings[key]),
  } as unknown as ConfigService;
  const getAccessToken = jest.fn().mockResolvedValue('access-token');
  const waivioAuth = {
    getAccessToken,
    getStatus: jest.fn(() => ({ active: true })),
  } as unknown as WaivioAuthSessionService;

  const service = new IpfsUploadService(
    config,
    new IpfsGatewayAuthService(config as never, waivioAuth),
  );
  const mockedStat = stat as jest.MockedFunction<typeof stat>;
  const mockedReadFile = readFile as jest.MockedFunction<typeof readFile>;

  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('rejects missing file path', async () => {
    await expect(service.uploadImage('   ')).rejects.toThrow('filePath is required');
  });

  it('rejects files above 50 MiB at validation boundary', async () => {
    mockedStat.mockResolvedValue({
      isFile: () => true,
      size: IPFS_UPLOAD_MAX_BYTES + 1,
    } as never);

    await expect(service.uploadImage('big.png')).rejects.toThrow('50 MiB');
  });

  it('uploads with image/jpeg MIME and returns contentUrl', async () => {
    mockedStat.mockResolvedValue({
      isFile: () => true,
      size: 1024,
    } as never);
    mockedReadFile.mockResolvedValue(Buffer.from('jpeg-bytes'));

    let uploadedMime = '';
    (global.fetch as jest.Mock).mockImplementation(
      async (_url: string, init: RequestInit) => {
        const form = init.body as FormData;
        const file = form.get('file');
        if (file instanceof Blob) {
          uploadedMime = file.type;
        }
        return new Response(JSON.stringify({ cid: 'QmTestCid' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    );

    const result = await service.uploadImage('/tmp/photo.jpg');

    expect(uploadedMime).toBe('image/jpeg');
    expect(result).toEqual({
      cid: 'QmTestCid',
      contentUrl:
        'https://waiviodev.com/ipfs-gateway/content/image/QmTestCid',
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'https://waiviodev.com/ipfs-gateway/upload/image',
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: 'Bearer access-token' },
      }),
    );
  });

  describe('uploadFile', () => {
    it('rejects when both filePath and content are provided', async () => {
      await expect(
        service.uploadFile({ filePath: 'a.json', content: '{}' }),
      ).rejects.toThrow('Provide exactly one of filePath or content');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('rejects when neither filePath nor content is provided', async () => {
      await expect(service.uploadFile({})).rejects.toThrow(
        'Provide exactly one of filePath or content',
      );
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('rejects inline content above the file cap before fetch', async () => {
      const oversized = 'x'.repeat(IPFS_UPLOAD_FILE_MAX_BYTES + 1);
      await expect(service.uploadFile({ content: oversized })).rejects.toThrow(
        'MiB limit',
      );
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('uploads inline content and returns cid', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        new Response(JSON.stringify({ cid: 'QmFileCid' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      const result = await service.uploadFile({
        content: '{"events":[]}',
        filename: 'odl-test.json',
      });

      expect(result.cid).toBe('QmFileCid');
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/upload/file'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer access-token',
            'Content-Type': 'application/octet-stream',
          }),
        }),
      );
    });

    it('uploads with the account API key instead of a Waivio session', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        new Response(JSON.stringify({ cid: 'QmKeyCid' }), {
          status: 201,
          headers: {
            'Content-Type': 'application/json',
            'RateLimit-Limit': '5',
            'RateLimit-Remaining': '3',
            'RateLimit-Reset': '41',
          },
        }),
      );

      const result = await service.uploadFile({ content: '{}', account: 'bob' });

      expect(result).toMatchObject({
        cid: 'QmKeyCid',
        rateLimit: { limit: 5, remaining: 3, resetSec: 41 },
      });
      const init = (global.fetch as jest.Mock).mock.calls[0][1] as RequestInit;
      expect(init.headers).toEqual({
        'X-API-Key': 'opin_sk_bob',
        'Content-Type': 'application/octet-stream',
      });
      expect(getAccessToken).not.toHaveBeenCalled();
    });

    it('names the wait when the upload limit is reached', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        new Response(JSON.stringify({ message: 'Too many uploads', code: 'RATE_LIMIT_EXCEEDED' }), {
          status: 429,
          headers: { 'Retry-After': '17' },
        }),
      );

      await expect(service.uploadFile({ content: '{}', account: 'bob' })).rejects.toThrow(
        'IPFS upload limit reached for @bob (RATE_LIMIT_EXCEEDED); retry in 17s',
      );
    });

    it('does not retry a rejected API key and says how to replace it', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        new Response(JSON.stringify({ code: 'API_KEY_INVALID' }), { status: 401 }),
      );

      await expect(service.uploadFile({ content: '{}', account: 'bob' })).rejects.toThrow(
        'create a new one at https://waivio.test/api-keys',
      );
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('reports an API key that cannot be checked right now', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        new Response(JSON.stringify({ code: 'API_KEY_CHECK_UNAVAILABLE' }), { status: 503 }),
      );

      await expect(service.uploadFile({ content: '{}', account: 'bob' })).rejects.toThrow(
        'cannot check the API key for @bob right now',
      );
    });

    it('refreshes a rejected JWT once', async () => {
      (global.fetch as jest.Mock)
        .mockResolvedValueOnce(new Response('', { status: 401 }))
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ cid: 'QmRetry' }), { status: 201 }),
        );

      const result = await service.uploadFile({ content: '{}' });

      expect(result.cid).toBe('QmRetry');
      expect(getAccessToken).toHaveBeenLastCalledWith('alice', true);
    });

    it('surfaces gateway 401 without returning a cid', async () => {
      (global.fetch as jest.Mock).mockResolvedValue(
        new Response('', { status: 401 }),
      );

      await expect(service.uploadFile({ content: '{}' })).rejects.toThrow(
        '401',
      );
    });
  });

  it('reads upload limits without counting an upload', async () => {
    const limits = {
      mode: 'enforce',
      limits: { per_minute: 5, per_day: 100 },
      usage: { minute: 1, day: 9 },
      reset: { minute_sec: 30, day_sec: 4000 },
    };
    (global.fetch as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify(limits), { status: 200 }),
    );

    await expect(service.uploadLimits('bob')).resolves.toEqual(limits);
    expect(global.fetch).toHaveBeenCalledWith(
      'https://waiviodev.com/ipfs-gateway/upload/rate-limit/me',
      { method: 'GET', headers: { 'X-API-Key': 'opin_sk_bob' } },
    );
  });

  it('asks for credentials when the account has neither API key nor session', async () => {
    (waivioAuth.getStatus as jest.Mock).mockReturnValueOnce({ active: false });

    await expect(service.uploadLimits('alice')).rejects.toThrow(
      'add "apiKey" to its accounts.json entry or run waivio_auth_start',
    );
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('surfaces gateway 400 message', async () => {
    mockedStat.mockResolvedValue({
      isFile: () => true,
      size: 512,
    } as never);
    mockedReadFile.mockResolvedValue(Buffer.from('bad'));

    (global.fetch as jest.Mock).mockResolvedValue(
      new Response(
        JSON.stringify({
          message: 'Unsupported image type: application/octet-stream',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(service.uploadImage('bad.png')).rejects.toThrow(
      'Invalid image upload: Unsupported image type: application/octet-stream',
    );
  });
});
