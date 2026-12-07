import { Injectable, Logger } from '@nestjs/common';
import {
  hashApiKeySecret,
  isApiKeySecretValid,
  parseApiKey,
  RedisClientFactory,
} from '@opden-data-layer/clients';
import { z } from 'zod';

import { redisKey } from '../constants/redis-keys';
import { API_KEY_CACHE_TTL_SEC } from '../constants/upload-rate-limit.constants';
import { AuthApiKeysClient } from './auth-api-keys.client';
import { ApiKeyInvalidError, type VerifiedApiKey } from './upload-caller';

/** A key auth-api confirmed, with the hash of its secret (the key id alone is public). */
const cachedKeySchema = z.object({
  account: z.string().min(1),
  keyId: z.string().min(1),
  secretHash: z.string().min(1),
});

type CachedKey = z.infer<typeof cachedKeySchema>;

/**
 * Verifies `opin_sk_` keys through auth-api. Only confirmed keys are cached (by key id,
 * {@link API_KEY_CACHE_TTL_SEC}, dropped by auth-api on revocation): caching a miss would
 * let anyone who knows a key id block its owner with a wrong secret.
 */
@Injectable()
export class ApiKeyVerifierService {
  private readonly logger = new Logger(ApiKeyVerifierService.name);

  constructor(
    private readonly authApi: AuthApiKeysClient,
    private readonly redis: RedisClientFactory,
  ) {}

  /** Throws {@link ApiKeyInvalidError} or `ApiKeyCheckUnavailableError`. */
  async verify(raw: string): Promise<VerifiedApiKey> {
    const parsed = parseApiKey(raw);
    if (!parsed) {
      throw new ApiKeyInvalidError();
    }
    const cached = await this.readCache(parsed.keyId);
    if (cached) {
      if (!isApiKeySecretValid(parsed.secret, cached.secretHash)) {
        throw new ApiKeyInvalidError();
      }
      return { account: cached.account, keyId: cached.keyId };
    }
    const verified = await this.authApi.verify(raw);
    if (!verified) {
      throw new ApiKeyInvalidError();
    }
    await this.writeCache({
      ...verified,
      secretHash: hashApiKeySecret(parsed.secret),
    });
    return verified;
  }

  /** `null` when not cached or Redis is unavailable (auth-api is asked instead). */
  private async readCache(keyId: string): Promise<CachedKey | null> {
    try {
      const raw = await this.redis.getClient().get(redisKey.apiKey(keyId));
      if (raw === null) {
        return null;
      }
      const parsed = cachedKeySchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
    } catch (e) {
      this.logger.error((e as Error).message);
      return null;
    }
  }

  private async writeCache(entry: CachedKey): Promise<void> {
    try {
      await this.redis
        .getClient()
        .set(
          redisKey.apiKey(entry.keyId),
          JSON.stringify(entry),
          API_KEY_CACHE_TTL_SEC,
        );
    } catch (e) {
      this.logger.error((e as Error).message);
    }
  }
}
