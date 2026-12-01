import { Module } from '@nestjs/common';
import { AuthDomainModule } from '../domain/auth-domain.module';
import { TokenModule } from '../domain/token/token.module';
import { ApiKeysController } from './api-keys.controller';
import { AuthController } from './auth.controller';

/**
 * `TokenModule` provides the `JwtService` that `JwtAccessGuard` (api-keys routes)
 * needs: the same secret that signs access tokens, no second JWT registration.
 */
@Module({
  imports: [AuthDomainModule, TokenModule],
  controllers: [AuthController, ApiKeysController],
})
export class ControllersModule {}
