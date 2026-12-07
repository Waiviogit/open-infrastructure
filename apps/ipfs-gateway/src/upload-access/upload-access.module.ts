import { Module } from '@nestjs/common';
import { JwtAuthModule } from '@opden-data-layer/clients';

import { ApiKeyVerifierService } from './api-key-verifier.service';
import { AuthApiKeysClient } from './auth-api-keys.client';
import { UploadAccessGuard } from './upload-access.guard';
import { UploadCallerService } from './upload-caller.service';
import { UploadRateLimiterService } from './upload-rate-limiter.service';

/** Provides {@link UploadAccessGuard} for the upload routes; see docs/apps/ipfs-gateway/spec/upload-rate-limit.md. */
@Module({
  imports: [JwtAuthModule],
  providers: [
    AuthApiKeysClient,
    ApiKeyVerifierService,
    UploadCallerService,
    UploadRateLimiterService,
    UploadAccessGuard,
  ],
  exports: [UploadAccessGuard, UploadCallerService, UploadRateLimiterService],
})
export class UploadAccessModule {}
