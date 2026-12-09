import { Injectable, Logger } from '@nestjs/common';
import { OblOfferLinksRepository } from '../../repositories';
import type { OdlEventContext } from '../odl-shared';
import { NotificationEmitterService } from '../notification-adapter/notification-emitter.service';

type NotificationEventBody = Parameters<
  NotificationEmitterService['emitWithContext']
>[1];

@Injectable()
export class OblNotificationService {
  private readonly logger = new Logger(OblNotificationService.name);

  constructor(
    private readonly notificationEmitter: NotificationEmitterService,
    private readonly offerLinks: OblOfferLinksRepository,
  ) {}

  emit(ctx: OdlEventContext, body: NotificationEventBody): void {
    this.notificationEmitter.emitWithContext(
      this.notificationEmitter.odlContext(ctx),
      body,
    );
  }

  /**
   * Signed offer / request wrapper of `offerId`, so offer events also reach the wrapper's
   * bell followers. The offer row is already written: a failed lookup only drops followers.
   */
  async offerObjectId(offerId: string): Promise<string | null> {
    try {
      return await this.offerLinks.findLinkedObjectId(offerId);
    } catch (e) {
      this.logger.warn(`offer ${offerId}: wrapper lookup failed: ${(e as Error).message}`);
      return null;
    }
  }
}
