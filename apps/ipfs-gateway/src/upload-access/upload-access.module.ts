import { Module } from '@nestjs/common';
import { JwtAuthModule } from '@opden-data-layer/clients';

import { ApiKeyVerifierService } from './api-key-verifier.service';
import { AuthApiKeysClient } from './auth-api-keys.client';
import { UploadAccessGuard } from './upload-access.guard';
import { UploadCallerGuard } from './upload-caller.guard';
import { UploadCallerService } from './upload-caller.service';
import { UploadLimitsService } from './upload-limits.service';
import { UploadRateLimiterService } from './upload-rate-limiter.service';

/**
 * Upload authentication and limits: {@link UploadAccessGuard} for upload routes,
 * {@link UploadCallerGuard} + {@link UploadLimitsService} for the limits route.
 * @see docs/apps/ipfs-gateway/spec/upload-rate-limit.md
 */
@Module({
  imports: [JwtAuthModule],
  providers: [
    AuthApiKeysClient,
    ApiKeyVerifierService,
    UploadCallerService,
    UploadRateLimiterService,
    UploadCallerGuard,
    UploadAccessGuard,
    UploadLimitsService,
  ],
  exports: [
    UploadAccessGuard,
    UploadCallerGuard,
    UploadCallerService,
    UploadRateLimiterService,
    UploadLimitsService,
  ],
})
export class UploadAccessModule {}
