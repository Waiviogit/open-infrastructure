import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { normalizeHiveAccountInput } from '@opden-data-layer/common';
import {
  CurrentJwtUser,
  JwtAccessGuard,
  type JwtAccessUser,
} from '@opden-data-layer/clients';
import {
  ApiKeyNotFoundError,
  ApiKeysLimitReachedError,
  ApiKeysService,
  type ApiKeyListResponse,
  type CreatedApiKeyResponse,
} from '../domain/api-keys';
import { ZodBodyPipe, ZodParamsPipe } from '../pipes';
import {
  apiKeyParamsSchema,
  createApiKeyBodySchema,
  type ApiKeyParams,
  type CreateApiKeyBody,
} from './api-keys.schemas';

function rethrowApiKeysError(error: unknown): never {
  if (error instanceof ApiKeysLimitReachedError) {
    throw new ConflictException({
      message: `API keys limit reached (${error.limit} active per account)`,
      code: 'API_KEYS_LIMIT_REACHED',
    });
  }
  if (error instanceof ApiKeyNotFoundError) {
    throw new NotFoundException({
      message: 'API key not found',
      code: 'API_KEY_NOT_FOUND',
    });
  }
  throw error;
}

/**
 * The account's own API keys. Only a signed-in user (access JWT) manages keys;
 * an API key cannot issue or revoke keys.
 * @see docs/apps/auth-api/spec/api-keys.md
 */
@Controller({ path: 'api-keys', version: '1' })
@UseGuards(JwtAccessGuard)
export class ApiKeysController {
  constructor(private readonly apiKeys: ApiKeysService) {}

  @Get()
  list(@CurrentJwtUser() user: JwtAccessUser): Promise<ApiKeyListResponse> {
    return this.apiKeys.list(normalizeHiveAccountInput(user.sub));
  }

  @Post()
  async create(
    @CurrentJwtUser() user: JwtAccessUser,
    @Body(new ZodBodyPipe(createApiKeyBodySchema)) body: CreateApiKeyBody,
  ): Promise<CreatedApiKeyResponse> {
    try {
      return await this.apiKeys.create(normalizeHiveAccountInput(user.sub), body.label);
    } catch (error) {
      rethrowApiKeysError(error);
    }
  }

  @Delete(':keyId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(
    @CurrentJwtUser() user: JwtAccessUser,
    @Param(new ZodParamsPipe(apiKeyParamsSchema)) params: ApiKeyParams,
  ): Promise<void> {
    try {
      await this.apiKeys.revoke(normalizeHiveAccountInput(user.sub), params.keyId);
    } catch (error) {
      rethrowApiKeysError(error);
    }
  }
}
