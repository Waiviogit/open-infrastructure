import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiKeyInvalidError,
  ApiKeysService,
  type VerifiedApiKeyResponse,
} from '../domain/api-keys';
import { ZodBodyPipe } from '../pipes';
import {
  verifyApiKeyBodySchema,
  type VerifyApiKeyBody,
} from './api-keys.schemas';
import { InternalServiceKeyGuard } from './internal-service-key.guard';

/**
 * Server-to-server key verification for services without access to `api_keys`
 * (ipfs-gateway). Guarded by `INTERNAL_API_KEY`; nginx does not expose `/auth/v1/internal/`.
 * @see docs/apps/auth-api/spec/api-keys.md
 */
@Controller({ path: 'internal/api-keys', version: '1' })
@UseGuards(InternalServiceKeyGuard)
export class InternalApiKeysController {
  constructor(private readonly apiKeys: ApiKeysService) {}

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  async verify(
    @Body(new ZodBodyPipe(verifyApiKeyBodySchema)) body: VerifyApiKeyBody,
  ): Promise<VerifiedApiKeyResponse> {
    try {
      return await this.apiKeys.verify(body.key);
    } catch (error) {
      if (error instanceof ApiKeyInvalidError) {
        return { valid: false };
      }
      throw error;
    }
  }
}
