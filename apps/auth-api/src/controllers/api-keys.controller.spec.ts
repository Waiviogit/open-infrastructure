import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { JwtAccessGuard } from '@opden-data-layer/clients';
import {
  ApiKeyNotFoundError,
  ApiKeysLimitReachedError,
  type ApiKeysService,
} from '../domain/api-keys';
import { ZodBodyPipe, ZodParamsPipe } from '../pipes';
import { ApiKeysController } from './api-keys.controller';
import { apiKeyParamsSchema, createApiKeyBodySchema } from './api-keys.schemas';

const USER = { sub: 'Alice' };

function controllerWith(service: Partial<ApiKeysService>): ApiKeysController {
  return new ApiKeysController(service as ApiKeysService);
}

describe('ApiKeysController', () => {
  it('guards every route with JwtAccessGuard at class level', () => {
    const guards: unknown[] = Reflect.getMetadata(GUARDS_METADATA, ApiKeysController);

    expect(guards).toContain(JwtAccessGuard);
  });

  it('scopes calls to the normalized JWT subject', async () => {
    const list = jest.fn().mockResolvedValue({ items: [], maxActive: 5 });

    await controllerWith({ list }).list(USER);

    expect(list).toHaveBeenCalledWith('alice');
  });

  it('maps the active-keys limit to 409 with a code', async () => {
    const create = jest
      .fn()
      .mockRejectedValue(new ApiKeysLimitReachedError(5));

    const error = await controllerWith({ create })
      .create(USER, { label: 'x' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toEqual(
      expect.objectContaining({ code: 'API_KEYS_LIMIT_REACHED' }),
    );
  });

  it('maps an unknown key to 404 with a code', async () => {
    const revoke = jest
      .fn()
      .mockRejectedValue(new ApiKeyNotFoundError('a1b2c3d4e5f6'));

    const error = await controllerWith({ revoke })
      .revoke(USER, { keyId: 'a1b2c3d4e5f6' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(NotFoundException);
    expect((error as NotFoundException).getResponse()).toEqual(
      expect.objectContaining({ code: 'API_KEY_NOT_FOUND' }),
    );
  });

  it.each([
    ['empty label', { label: '   ' }],
    ['long label', { label: 'x'.repeat(61) }],
    ['missing label', {}],
  ])('rejects a create body with %s', (_name, body) => {
    expect(() => new ZodBodyPipe(createApiKeyBodySchema).transform(body)).toThrow(
      BadRequestException,
    );
  });

  it('trims the label', () => {
    expect(new ZodBodyPipe(createApiKeyBodySchema).transform({ label: ' bot ' })).toEqual({
      label: 'bot',
    });
  });

  it('rejects a malformed key id', () => {
    expect(() =>
      new ZodParamsPipe(apiKeyParamsSchema).transform({ keyId: '../x' }),
    ).toThrow(BadRequestException);
  });
});
