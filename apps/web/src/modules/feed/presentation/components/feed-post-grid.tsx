'use client';

import { useModerationSession } from '@/modules/moderation';

import type { FeedStoryView } from '../../application/dto/feed-story.dto';

import { StoryPreviewTile } from './story-preview-tile';

export type FeedPostGridProps = {
  items: FeedStoryView[];
  /** Signed-in viewer: posts they hid or muted on this page (e.g. in the post modal) leave the grid. */
  currentUsername: string | null;
};

/**
 * Dense square preview grid for profile posts (Instagram shell mode).
 * Column ramp and gap are defined in `theme.css` (`.instagram-post-grid`) so
 * counts follow the main column width with sidebars hidden.
 */
export function FeedPostGrid({ items, currentUsername }: FeedPostGridProps) {
  const visibleItems = useModerationSession(currentUsername).filterVisible(items);

  return (
    <div className="instagram-post-grid">
      {visibleItems.map((story) => (
        <StoryPreviewTile key={story.id} story={story} />
      ))}
    </div>
  );
}
