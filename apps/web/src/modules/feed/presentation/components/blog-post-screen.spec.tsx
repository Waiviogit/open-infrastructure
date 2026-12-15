/**
 * @jest-environment jsdom
 */
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { render, screen } from '@testing-library/react';

import type { FeedStoryView } from '../../application/dto/feed-story.dto';

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({
    children,
    href,
    prefetch,
    ...rest
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: unknown }) => (
    <a href={href} data-prefetch={String(prefetch)} {...rest}>
      {children}
    </a>
  ),
  useLinkStatus: () => ({ pending: false }),
}));

jest.mock('@/i18n/providers/i18n-provider', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: 'en-US',
  }),
}));

jest.mock('@/modules/auth', () => ({
  useLoginModal: () => ({ openLogin: jest.fn() }),
}));

const mockModeration = {
  pending: false,
  error: null,
  hidden: false,
  authorMuted: false,
  hide: jest.fn(),
  muteConfirmOpen: false,
  requestMute: jest.fn(),
  cancelMute: jest.fn(),
  confirmMute: jest.fn(),
};

jest.mock('@/modules/moderation', () => ({
  useContentModeration: () => mockModeration,
  ContentModerationFeedback: () => null,
  ContentHiddenNotice: ({ reason }: { reason: string }) => (
    <p data-testid="hidden-notice">{reason}</p>
  ),
}));

jest.mock('@/shared/presentation', () => ({
  SocialEmbedHtml: () => null,
  StatHoverTooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  UserAvatar: ({ username }: { username: string }) => (
    <span data-testid={`avatar-${username}`}>{username}</span>
  ),
}));

jest.mock('./story-utils', () => ({
  formatRelativeFeedTime: () => '1h',
  formatReputation: () => null,
}));

jest.mock('./linked-objects-section', () => ({
  LinkedObjectsSection: () => null,
}));

jest.mock('./story-comments-section', () => ({
  StoryCommentsSection: () => null,
}));

jest.mock('./story-overflow-menu', () => ({
  StoryOverflowMenu: () => null,
}));

jest.mock('./story-reblog-button', () => ({
  StoryReblogButton: () => null,
}));

jest.mock('./story-stat-button', () => ({
  StoryStatButton: () => null,
}));

jest.mock('./story-vote-button', () => ({
  StoryVoteButton: () => null,
}));

jest.mock('./story-comment-editor', () => ({
  StoryCommentEditor: () => null,
}));

jest.mock('./story-reward-badge', () => ({
  StoryRewardBadge: () => null,
}));

import { BlogPostScreen } from './blog-post-screen';

const story: FeedStoryView = {
  id: 'foodster/bechamel',
  authorName: 'foodster',
  authorDisplayName: 'Foodster',
  permlink: 'bechamel',
  createdAt: '2026-05-19T10:00:00.000Z',
  excerpt: 'Sauce.',
  title: 'Bechamel',
  rebloggedByViewer: false,
  waivRewardEligible: false,
};

function renderScreen(variant: 'page' | 'modal' = 'page') {
  return render(
    <BlogPostScreen
      variant={variant}
      story={story}
      bodyHtmlSafe="<p>Sauce.</p>"
      currentUsername={null}
    />,
  );
}

describe('BlogPostScreen author links', () => {
  it('links avatar and display name to the author profile on the page variant', () => {
    renderScreen('page');

    const avatarLink = screen.getByRole('link', { name: 'View profile: @foodster' });
    expect(avatarLink).toHaveAttribute('href', '/@foodster');

    const nameLink = screen.getByRole('link', { name: 'Foodster' });
    expect(nameLink).toHaveAttribute('href', '/@foodster');
  });

  it('links avatar and display name to the author profile on the modal variant', () => {
    renderScreen('modal');

    const avatarLink = screen.getByRole('link', { name: 'View profile: @foodster' });
    expect(avatarLink).toHaveAttribute('href', '/@foodster');

    const nameLink = screen.getByRole('link', { name: 'Foodster' });
    expect(nameLink).toHaveAttribute('href', '/@foodster');
  });
});

describe('BlogPostScreen moderation', () => {
  afterEach(() => {
    mockModeration.hidden = false;
    mockModeration.authorMuted = false;
  });

  it.each([
    ['hidden', 'hidden'],
    ['authorMuted', 'muted'],
  ] as const)('replaces the post with a notice once the viewer made it %s', (flag, reason) => {
    mockModeration[flag] = true;
    renderScreen('page');

    expect(screen.getByTestId('hidden-notice')).toHaveTextContent(reason);
    expect(screen.queryByRole('heading', { name: 'Bechamel' })).toBeNull();
  });
});

describe('BlogPostScreen time label', () => {
  it('shows the relative post time by default', () => {
    const { container } = renderScreen('modal');

    expect(screen.getByText('1h')).toBeInTheDocument();
    expect(container.querySelector('time')).not.toBeNull();
  });

  it('shows the override label instead of the post time (editor preview)', () => {
    const { container } = render(
      <BlogPostScreen
        variant="modal"
        story={story}
        bodyHtmlSafe="<p>Sauce.</p>"
        currentUsername="foodster"
        timeLabelOverride="Preview"
      />,
    );

    expect(screen.getByText('Preview')).toBeInTheDocument();
    expect(screen.queryByText('1h')).toBeNull();
    expect(container.querySelector('time')).toBeNull();
  });
});
