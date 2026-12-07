import { Controller, Get, UseGuards } from '@nestjs/common';

import {
  CurrentUploadCaller,
  UploadCallerGuard,
  UploadLimitsService,
  type UploadCaller,
  type UploadLimitsResponse,
} from '../upload-access';

/** The caller's upload limits and usage; authenticated like an upload, never counted. */
@Controller('upload/rate-limit')
export class UploadLimitsController {
  constructor(private readonly limits: UploadLimitsService) {}

  @Get('me')
  @UseGuards(UploadCallerGuard)
  me(
    @CurrentUploadCaller() caller: UploadCaller,
  ): Promise<UploadLimitsResponse> {
    return this.limits.forCaller(caller);
  }
}
