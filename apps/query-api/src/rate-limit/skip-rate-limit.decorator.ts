import { SetMetadata } from '@nestjs/common';

export const SKIP_RATE_LIMIT_KEY = 'rateLimit:skip';

/** Excludes a route (or controller) from request rate limiting, e.g. internal endpoints with their own token. */
export const SkipRateLimit = (): MethodDecorator & ClassDecorator =>
  SetMetadata(SKIP_RATE_LIMIT_KEY, true);
