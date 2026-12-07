import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ApiKeyInvalidError, type ApiKeysService } from '../domain/api-keys';
import { InternalApiKeysController } from './internal-api-keys.controller';
import { InternalServiceKeyGuard } from './internal-service-key.guard';

const INTERNAL_KEY = 'i'.repeat(40);

function guardWith(internalKey: string | undefined): InternalServiceKeyGuard {
  const config = { get: () => internalKey } as unknown as ConfigService;
  return new InternalServiceKeyGuard(config);
}

function contextWith(headers: Record<string, string>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

describe('InternalApiKeysController', () => {
  it('is guarded by the internal service key', () => {
    const guards: unknown[] = Reflect.getMetadata(
      GUARDS_METADATA,
      InternalApiKeysController,
    );

    expect(guards).toContain(InternalServiceKeyGuard);
  });

  it('returns the verified owner', async () => {
    const verify = jest
      .fn()
      .mockResolvedValue({ valid: true, account: 'alice', keyId: 'k' });
    const controller = new InternalApiKeysController({
      verify,
    } as unknown as ApiKeysService);

    await expect(controller.verify({ key: 'opin_sk_x' })).resolves.toEqual({
      valid: true,
      account: 'alice',
      keyId: 'k',
    });
  });

  it('answers valid: false for an invalid key and re-throws other errors', async () => {
    const verify = jest.fn().mockRejectedValueOnce(new ApiKeyInvalidError());
    const controller = new InternalApiKeysController({
      verify,
    } as unknown as ApiKeysService);

    await expect(controller.verify({ key: 'bad' })).resolves.toEqual({
      valid: false,
    });

    verify.mockRejectedValueOnce(new Error('db down'));
    await expect(controller.verify({ key: 'x' })).rejects.toThrow('db down');
  });
});

describe('InternalServiceKeyGuard', () => {
  it('lets through the configured key', () => {
    expect(
      guardWith(INTERNAL_KEY).canActivate(
        contextWith({ 'x-api-key': INTERNAL_KEY }),
      ),
    ).toBe(true);
  });

  it('rejects a wrong or missing key', () => {
    const guard = guardWith(INTERNAL_KEY);

    expect(() =>
      guard.canActivate(contextWith({ 'x-api-key': 'wrong' })),
    ).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(contextWith({}))).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects everything when no internal key is configured', () => {
    expect(() =>
      guardWith(undefined).canActivate(
        contextWith({ 'x-api-key': INTERNAL_KEY }),
      ),
    ).toThrow(UnauthorizedException);
  });
});
