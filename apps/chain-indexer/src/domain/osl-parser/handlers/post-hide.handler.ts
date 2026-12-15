import { Injectable, Logger } from '@nestjs/common';
import { blockTimestampToUnixSeconds } from '@opden-data-layer/core';
import { PostHidesRepository } from '../../../repositories/post-hides.repository';
import type { OdlActionHandler, OdlEventContext } from '../../odl-shared';
import { postHidePayloadSchema } from '../osl-envelope.schema';

/**
 * Hides or unhides Hive content by `(author, permlink)` on behalf of the signer.
 * The content is not looked up: a hide also covers comments and posts that are not indexed.
 * Whether a hide is personal or app-wide is decided at read time from governance moderators.
 * @see docs/spec/content-moderation.md
 */
@Injectable()
export class PostHideHandler implements OdlActionHandler {
  readonly action = 'post_hide';
  private readonly logger = new Logger(PostHideHandler.name);

  constructor(private readonly postHidesRepository: PostHidesRepository) {}

  async handle(payload: Record<string, unknown>, ctx: OdlEventContext): Promise<void> {
    const result = postHidePayloadSchema.safeParse(payload);
    if (!result.success) {
      this.logger.warn(`Invalid post_hide payload: ${result.error.message}`);
      return;
    }

    const { author, permlink, action } = result.data;
    if (action === 'unhide') {
      await this.postHidesRepository.deleteHide(ctx.creator, author, permlink);
      return;
    }

    await this.postHidesRepository.insertHide({
      hider: ctx.creator,
      author,
      permlink,
      hidden_at_unix: blockTimestampToUnixSeconds(ctx.timestamp),
      event_seq: ctx.eventSeq,
    });
  }
}
