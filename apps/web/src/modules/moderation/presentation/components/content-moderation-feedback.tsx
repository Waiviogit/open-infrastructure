'use client';

import type { ContentModerationControls } from '../hooks/use-content-moderation';
import { MuteAccountConfirmModal } from './mute-account-confirm-modal';

export type ContentModerationFeedbackProps = {
  /** Author the "Mute" action targets. */
  account: string;
  controls: ContentModerationControls;
};

/** Inline broadcast error and the mute confirmation of one {@link ContentModerationControls}. */
export function ContentModerationFeedback({ account, controls }: ContentModerationFeedbackProps) {
  return (
    <>
      {controls.error ? (
        <p className="mt-2 text-caption text-error" role="alert">
          {controls.error}
        </p>
      ) : null}
      <MuteAccountConfirmModal
        open={controls.muteConfirmOpen}
        account={account}
        pending={controls.pending}
        onClose={controls.cancelMute}
        onConfirm={controls.confirmMute}
      />
    </>
  );
}
