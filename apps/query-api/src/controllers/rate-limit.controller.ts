import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  CurrentJwtUser,
  JwtAccessGuard,
  normalizeHiveAccount,
  type JwtAccessUser,
} from '../auth';
import {
  GetRateLimitStatusEndpoint,
  type RateLimitStatusResponse,
} from '../rate-limit';

/** The signed-in account's request limits and usage (owner-private, not mirrored in MCP). */
@Controller({ path: 'rate-limit', version: '1' })
@UseGuards(JwtAccessGuard)
export class RateLimitController {
  constructor(private readonly status: GetRateLimitStatusEndpoint) {}

  @Get('me')
  me(@CurrentJwtUser() user: JwtAccessUser): Promise<RateLimitStatusResponse> {
    return this.status.execute(normalizeHiveAccount(user.sub));
  }
}
