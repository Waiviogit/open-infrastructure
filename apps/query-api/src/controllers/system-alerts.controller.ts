import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import {
  SystemAlertsIngestService,
  webErrorReportSchema,
  type WebErrorReport,
} from '../domain/system-alerts-ingest';
import { ZodBodyPipe } from '../pipes';

export const SYSTEM_ALERTS_TOKEN_HEADER = 'x-system-alerts-token';

/** Internal: the web server relays its server errors here (it has no Redis). */
@Controller({ path: 'internal/system-alerts', version: '1' })
export class SystemAlertsController {
  constructor(private readonly ingest: SystemAlertsIngestService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  report(
    @Headers(SYSTEM_ALERTS_TOKEN_HEADER) token: string | undefined,
    @Body(new ZodBodyPipe(webErrorReportSchema)) body: WebErrorReport,
  ): void {
    const result = this.ingest.ingestWebError(token, body);
    if (result === 'disabled') {
      throw new NotFoundException();
    }
    if (result === 'unauthorized') {
      throw new UnauthorizedException();
    }
  }
}
