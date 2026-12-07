import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { RATE_LIMIT_ERROR_CODES } from '@opden-data-layer/clients';
import type { Request } from 'express';

import { API_KEY_CHECK_UNAVAILABLE_CODE } from '../constants/upload-rate-limit.constants';
import {
  ApiKeyCheckUnavailableError,
  ApiKeyInvalidError,
  attachUploadCaller,
  type UploadCaller,
} from './upload-caller';
import { UploadCallerService } from './upload-caller.service';

/**
 * Authenticates an upload caller (internal key, API key or access JWT) without counting
 * anything, and leaves it on the request (`CurrentUploadCaller`). 401 for no or a bad
 * credential, 503 when an API key cannot be checked.
 * @see docs/apps/ipfs-gateway/spec/upload-rate-limit.md
 */
@Injectable()
export class UploadCallerGuard implements CanActivate {
  constructor(private readonly callers: UploadCallerService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    await this.authenticate(context.switchToHttp().getRequest<Request>());
    return true;
  }

  async authenticate(req: Request): Promise<UploadCaller> {
    const caller = await this.identify(req);
    attachUploadCaller(req, caller);
    return caller;
  }

  private async identify(req: Request): Promise<UploadCaller> {
    let caller: UploadCaller | null;
    try {
      caller = await this.callers.identify(req);
    } catch (e) {
      if (e instanceof ApiKeyInvalidError) {
        throw new UnauthorizedException({
          message: 'Invalid API key',
          code: RATE_LIMIT_ERROR_CODES.invalidKey,
        });
      }
      if (e instanceof ApiKeyCheckUnavailableError) {
        throw new ServiceUnavailableException({
          message: 'API key cannot be checked right now',
          code: API_KEY_CHECK_UNAVAILABLE_CODE,
        });
      }
      throw e;
    }
    if (!caller) {
      throw new UnauthorizedException();
    }
    return caller;
  }
}
