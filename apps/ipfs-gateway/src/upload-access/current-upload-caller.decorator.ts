import {
  createParamDecorator,
  InternalServerErrorException,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

import { uploadCallerOf, type UploadCaller } from './upload-caller';

/** The caller authenticated by `UploadCallerGuard` / `UploadAccessGuard` on this route. */
export const CurrentUploadCaller = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UploadCaller => {
    const caller = uploadCallerOf(context.switchToHttp().getRequest<Request>());
    if (!caller) {
      throw new InternalServerErrorException(
        'Upload caller guard is missing on this route',
      );
    }
    return caller;
  },
);
