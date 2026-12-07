import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  API_KEY_HEADER,
  internalApiKeyMatcher,
  looksLikeApiKey,
} from '@opden-data-layer/clients';
import { normalizeHiveAccountInput } from '@opden-data-layer/common';
import type { Request } from 'express';

import { ApiKeyVerifierService } from './api-key-verifier.service';
import { ApiKeyInvalidError, type UploadCaller } from './upload-caller';

const BEARER_PREFIX = 'Bearer ';

function singleHeader(
  value: string | string[] | undefined,
): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

function bearerToken(header: string | undefined): string | undefined {
  if (!header?.startsWith(BEARER_PREFIX)) {
    return undefined;
  }
  const token = header.slice(BEARER_PREFIX.length).trim();
  return token || undefined;
}

/**
 * Identifies an uploader, in order: internal key in `X-API-Key` → API key in `X-API-Key`
 * → API key as `Authorization: Bearer opin_sk_…` → access JWT. `null` = no valid
 * credential (401). An invalid API key throws {@link ApiKeyInvalidError}; a key that
 * cannot be checked throws `ApiKeyCheckUnavailableError`.
 * @see docs/apps/ipfs-gateway/spec/upload-rate-limit.md
 */
@Injectable()
export class UploadCallerService {
  private readonly isInternalKey: (value: string) => boolean;

  constructor(
    config: ConfigService,
    private readonly jwt: JwtService,
    private readonly apiKeys: ApiKeyVerifierService,
  ) {
    this.isInternalKey = internalApiKeyMatcher(
      config.get<string>('rateLimit.internalApiKey'),
    );
  }

  async identify(req: Request): Promise<UploadCaller | null> {
    const headerKey = singleHeader(req.headers[API_KEY_HEADER]);
    if (headerKey) {
      if (this.isInternalKey(headerKey)) {
        return { kind: 'internal' };
      }
      if (!looksLikeApiKey(headerKey)) {
        throw new ApiKeyInvalidError();
      }
      return this.fromApiKey(headerKey);
    }
    const bearer = bearerToken(singleHeader(req.headers.authorization));
    if (!bearer) {
      return null;
    }
    if (looksLikeApiKey(bearer)) {
      return this.fromApiKey(bearer);
    }
    const account = this.accountFromJwt(bearer);
    return account ? { kind: 'account', account, via: 'jwt' } : null;
  }

  private async fromApiKey(raw: string): Promise<UploadCaller> {
    const verified = await this.apiKeys.verify(raw);
    return {
      kind: 'account',
      account: normalizeHiveAccountInput(verified.account),
      via: 'api-key',
      keyId: verified.keyId,
    };
  }

  private accountFromJwt(token: string): string | null {
    try {
      const payload = this.jwt.verify<{ sub?: unknown; typ?: unknown }>(token);
      if (
        payload.typ !== 'access' ||
        typeof payload.sub !== 'string' ||
        !payload.sub
      ) {
        return null;
      }
      return normalizeHiveAccountInput(payload.sub);
    } catch {
      return null;
    }
  }
}
