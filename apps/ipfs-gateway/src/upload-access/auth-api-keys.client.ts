import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  API_KEY_HEADER,
  EXTERNAL_API_ALERTS,
  reportOwnCredentialStatus,
  type ExternalApiAlerts,
} from '@opden-data-layer/clients';
import { z } from 'zod';

import {
  AUTH_API_VERIFY_PATH,
  AUTH_API_VERIFY_TIMEOUT_MS,
} from '../constants/upload-rate-limit.constants';
import {
  ApiKeyCheckUnavailableError,
  type VerifiedApiKey,
} from './upload-caller';

const verifyResponseSchema = z.discriminatedUnion('valid', [
  z.object({
    valid: z.literal(true),
    account: z.string().min(1),
    keyId: z.string().min(1),
  }),
  z.object({ valid: z.literal(false) }),
]);

/**
 * Asks auth-api (owner of `api_keys`) whether a key is valid, signed with our
 * `INTERNAL_API_KEY`. `null` = invalid key; {@link ApiKeyCheckUnavailableError} = cannot tell.
 * @see docs/apps/auth-api/spec/api-keys.md
 */
@Injectable()
export class AuthApiKeysClient {
  private readonly logger = new Logger(AuthApiKeysClient.name);
  private readonly verifyUrl: string;
  private readonly internalApiKey: string | undefined;

  constructor(
    config: ConfigService,
    @Optional()
    @Inject(EXTERNAL_API_ALERTS)
    private readonly alerts: ExternalApiAlerts | null,
  ) {
    this.verifyUrl = `${config.getOrThrow<string>('authApi.url')}${AUTH_API_VERIFY_PATH}`;
    this.internalApiKey = config.get<string>('rateLimit.internalApiKey');
    if (!this.internalApiKey) {
      this.logger.warn(
        'INTERNAL_API_KEY is not set: uploads with an API key answer 503',
      );
    }
  }

  async verify(key: string): Promise<VerifiedApiKey | null> {
    if (!this.internalApiKey) {
      throw new ApiKeyCheckUnavailableError('INTERNAL_API_KEY not set');
    }
    let response: Response;
    try {
      response = await fetch(this.verifyUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [API_KEY_HEADER]: this.internalApiKey,
        },
        body: JSON.stringify({ key }),
        signal: AbortSignal.timeout(AUTH_API_VERIFY_TIMEOUT_MS),
      });
    } catch (e) {
      this.logger.error(
        `auth-api key verification failed: ${(e as Error).message}`,
      );
      throw new ApiKeyCheckUnavailableError('auth-api unreachable');
    }
    if (!response.ok) {
      this.logger.error(
        `auth-api key verification answered ${response.status}`,
      );
      reportOwnCredentialStatus(this.alerts, {
        api: 'auth-api',
        status: response.status,
        credential: 'INTERNAL_API_KEY',
        operation: `POST ${AUTH_API_VERIFY_PATH}`,
      });
      throw new ApiKeyCheckUnavailableError(
        `auth-api status ${response.status}`,
      );
    }
    const parsed = verifyResponseSchema.safeParse(
      await response.json().catch(() => null),
    );
    if (!parsed.success) {
      this.logger.error(
        'auth-api key verification returned an unexpected body',
      );
      throw new ApiKeyCheckUnavailableError('unexpected auth-api response');
    }
    return parsed.data.valid
      ? { account: parsed.data.account, keyId: parsed.data.keyId }
      : null;
  }
}
