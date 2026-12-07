import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  API_KEY_HEADER,
  internalApiKeyMatcher,
} from '@opden-data-layer/clients';
import type { Request } from 'express';

/**
 * Lets through only our own services: `X-API-Key` must equal `INTERNAL_API_KEY`.
 * Without a configured key every call is rejected (the internal routes are off).
 */
@Injectable()
export class InternalServiceKeyGuard implements CanActivate {
  private readonly matches: (value: string) => boolean;

  constructor(config: ConfigService) {
    this.matches = internalApiKeyMatcher(config.get<string>('internalApiKey'));
  }

  canActivate(context: ExecutionContext): boolean {
    const raw = context.switchToHttp().getRequest<Request>().headers[
      API_KEY_HEADER
    ];
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (!value || !this.matches(value)) {
      throw new UnauthorizedException({ message: 'Invalid service key' });
    }
    return true;
  }
}
