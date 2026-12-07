import { JwtService } from '@nestjs/jwt';
import type { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

import type { ApiKeyVerifierService } from './api-key-verifier.service';
import {
  ApiKeyCheckUnavailableError,
  ApiKeyInvalidError,
} from './upload-caller';
import { UploadCallerService } from './upload-caller.service';

const SECRET = 'jwt-secret-for-tests-only';
const INTERNAL_KEY = 'i'.repeat(40);
const API_KEY = `opin_sk_a1b2c3d4e5f6_${'ab'.repeat(32)}`;

const jwt = new JwtService({ secret: SECRET });

function request(headers: Record<string, string>): Request {
  return { headers } as unknown as Request;
}

/** `internalKey: undefined` = no internal key configured. */
function setup(
  { internalKey }: { internalKey?: string } = { internalKey: INTERNAL_KEY },
) {
  const verify = jest
    .fn()
    .mockResolvedValue({ account: 'Alice', keyId: 'a1b2c3d4e5f6' });
  const config = { get: () => internalKey } as unknown as ConfigService;
  const service = new UploadCallerService(config, jwt, {
    verify,
  } as unknown as ApiKeyVerifierService);
  return { service, verify };
}

describe('UploadCallerService', () => {
  it('treats the internal key as an uncounted internal caller', async () => {
    const { service, verify } = setup();

    await expect(
      service.identify(request({ 'x-api-key': INTERNAL_KEY })),
    ).resolves.toEqual({
      kind: 'internal',
    });
    expect(verify).not.toHaveBeenCalled();
  });

  it('resolves an API key in X-API-Key to its normalized owner', async () => {
    const { service, verify } = setup();

    await expect(
      service.identify(request({ 'x-api-key': API_KEY })),
    ).resolves.toEqual({
      kind: 'account',
      account: 'alice',
      via: 'api-key',
      keyId: 'a1b2c3d4e5f6',
    });
    expect(verify).toHaveBeenCalledWith(API_KEY);
  });

  it('rejects any other X-API-Key value, including the internal key when none is configured', async () => {
    await expect(
      setup().service.identify(request({ 'x-api-key': 'not-a-key' })),
    ).rejects.toBeInstanceOf(ApiKeyInvalidError);
    await expect(
      setup({}).service.identify(request({ 'x-api-key': INTERNAL_KEY })),
    ).rejects.toBeInstanceOf(ApiKeyInvalidError);
  });

  it('accepts an API key as a bearer token', async () => {
    const { service } = setup();

    await expect(
      service.identify(request({ authorization: `Bearer ${API_KEY}` })),
    ).resolves.toMatchObject({
      kind: 'account',
      account: 'alice',
      via: 'api-key',
    });
  });

  it('resolves an access JWT to its normalized subject', async () => {
    const token = jwt.sign({ sub: 'Bob', typ: 'access' });

    await expect(
      setup().service.identify(request({ authorization: `Bearer ${token}` })),
    ).resolves.toEqual({ kind: 'account', account: 'bob', via: 'jwt' });
  });

  it('returns null without a valid credential', async () => {
    const { service } = setup();
    const refresh = jwt.sign({ sub: 'bob', typ: 'refresh' });
    const foreign = new JwtService({ secret: 'other-secret' }).sign({
      sub: 'bob',
      typ: 'access',
    });

    await expect(service.identify(request({}))).resolves.toBeNull();
    await expect(
      service.identify(request({ authorization: `Bearer ${refresh}` })),
    ).resolves.toBeNull();
    await expect(
      service.identify(request({ authorization: `Bearer ${foreign}` })),
    ).resolves.toBeNull();
    await expect(
      service.identify(request({ authorization: 'Basic abc' })),
    ).resolves.toBeNull();
  });

  it('passes through key verification failures', async () => {
    const { service, verify } = setup();
    verify.mockRejectedValueOnce(new ApiKeyInvalidError());
    verify.mockRejectedValueOnce(new ApiKeyCheckUnavailableError('down'));

    await expect(
      service.identify(request({ 'x-api-key': API_KEY })),
    ).rejects.toBeInstanceOf(ApiKeyInvalidError);
    await expect(
      service.identify(request({ 'x-api-key': API_KEY })),
    ).rejects.toBeInstanceOf(ApiKeyCheckUnavailableError);
  });
});
