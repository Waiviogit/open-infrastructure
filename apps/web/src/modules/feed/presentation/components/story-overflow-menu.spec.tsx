/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';

import {
  StoryOverflowMenu,
  type StoryModerationMenu,
  type StoryObjectReviewMenu,
} from './story-overflow-menu';

const mockOpenLogin = jest.fn();

jest.mock('@/i18n/providers/i18n-provider', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: 'en-US' }),
}));

jest.mock('@/modules/auth', () => ({
  useLoginModal: () => ({ openLogin: mockOpenLogin }),
}));

function moderationMenu(overrides: Partial<StoryModerationMenu> = {}): StoryModerationMenu {
  return { kind: 'post', pending: false, onHide: jest.fn(), onMute: jest.fn(), ...overrides };
}

function openMenu() {
  fireEvent.click(
    screen.getByRole('button', { name: 'feed_story_menu_more_aria' }),
  );
}

describe('StoryOverflowMenu edit entry', () => {
  it('links a root post to /editor', () => {
    render(
      <StoryOverflowMenu
        authorName="alice"
        editHref="/editor?author=alice&permlink=p"
        currentUsername="alice"
        isOwnPost
        moderation={moderationMenu()}
      />,
    );
    openMenu();

    expect(
      screen.getByRole('menuitem', { name: 'feed_story_menu_edit' }),
    ).toHaveAttribute('href', '/editor?author=alice&permlink=p');
  });

  it('opens the inline editor for an own comment or thread', () => {
    const onEditInline = jest.fn();
    render(
      <StoryOverflowMenu
        authorName="alice"
        editHref={null}
        onEditInline={onEditInline}
        currentUsername="alice"
        isOwnPost
        moderation={moderationMenu()}
      />,
    );
    openMenu();

    expect(
      screen.queryByRole('menuitem', { name: 'feed_story_menu_edit' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'edit' }));
    expect(onEditInline).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it("has no edit entry on someone else's item", () => {
    render(
      <StoryOverflowMenu
        authorName="bob"
        editHref={null}
        onEditInline={jest.fn()}
        currentUsername="alice"
        isOwnPost={false}
        moderation={moderationMenu()}
      />,
    );
    openMenu();

    expect(screen.queryByRole('menuitem', { name: 'edit' })).toBeNull();
    expect(
      screen.queryByRole('menuitem', { name: 'feed_story_menu_edit' }),
    ).toBeNull();
  });
});

describe('StoryOverflowMenu object review entries', () => {
  function review(overrides: Partial<StoryObjectReviewMenu> = {}): StoryObjectReviewMenu {
    return {
      viewerPinned: false,
      pending: false,
      onPin: jest.fn(),
      onUnpin: jest.fn(),
      onRemove: jest.fn(),
      ...overrides,
    };
  }

  it('shows no Pin / Remove outside the object Posts feed', () => {
    render(
      <StoryOverflowMenu
        authorName="bob"
        editHref={null}
        currentUsername="alice"
        isOwnPost={false}
        moderation={moderationMenu()}
      />,
    );
    openMenu();

    expect(screen.queryByRole('menuitem', { name: 'object_post_menu_pin' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'object_post_menu_remove' })).toBeNull();
  });

  it('pins and removes on the object Posts feed', () => {
    const objectReview = review();
    render(
      <StoryOverflowMenu
        authorName="bob"
        editHref={null}
        currentUsername="alice"
        isOwnPost={false}
        moderation={moderationMenu()}
        objectReview={objectReview}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'object_post_menu_pin' }));
    expect(objectReview.onPin).toHaveBeenCalledTimes(1);

    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'object_post_menu_remove' }));
    expect(objectReview.onRemove).toHaveBeenCalledTimes(1);
  });

  it('offers Unpin for a post the viewer pinned', () => {
    const objectReview = review({ viewerPinned: true });
    render(
      <StoryOverflowMenu
        authorName="alice"
        editHref="/editor?author=alice&permlink=p"
        currentUsername="alice"
        isOwnPost
        moderation={moderationMenu()}
        objectReview={objectReview}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'object_post_menu_unpin' }));

    expect(objectReview.onUnpin).toHaveBeenCalledTimes(1);
    expect(objectReview.onPin).not.toHaveBeenCalled();
  });

  it('asks a logged-out viewer to log in instead of acting', () => {
    const objectReview = review();
    render(
      <StoryOverflowMenu
        authorName="bob"
        editHref={null}
        currentUsername={null}
        isOwnPost={false}
        moderation={moderationMenu()}
        objectReview={objectReview}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'object_post_menu_pin' }));

    expect(objectReview.onPin).not.toHaveBeenCalled();
  });
});

describe('StoryOverflowMenu moderation entries', () => {
  const HIDE = 'feed_story_menu_hide';
  const MUTE = 'feed_story_menu_mute_account';

  beforeEach(() => {
    mockOpenLogin.mockClear();
  });

  it("hides and mutes on someone else's post", () => {
    const moderation = moderationMenu();
    render(
      <StoryOverflowMenu
        authorName="alice"
        editHref={null}
        currentUsername="bob"
        isOwnPost={false}
        moderation={moderation}
      />,
    );
    openMenu();
    expect(screen.getByRole('menuitem', { name: HIDE })).toBeEnabled();
    expect(screen.getByRole('menuitem', { name: MUTE })).toBeEnabled();

    fireEvent.click(screen.getByRole('menuitem', { name: HIDE }));
    expect(moderation.onHide).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();

    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: MUTE }));
    expect(moderation.onMute).toHaveBeenCalledTimes(1);
  });

  it('has no Hide or Mute on the own post', () => {
    render(
      <StoryOverflowMenu
        authorName="alice"
        editHref="/editor?author=alice&permlink=p"
        currentUsername="alice"
        isOwnPost
        moderation={moderationMenu()}
      />,
    );
    openMenu();

    expect(screen.queryByRole('menuitem', { name: HIDE })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: MUTE })).toBeNull();
  });

  it('sends a guest to sign in instead of acting', () => {
    const moderation = moderationMenu();
    render(
      <StoryOverflowMenu
        authorName="alice"
        editHref={null}
        currentUsername={null}
        isOwnPost={false}
        moderation={moderation}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: HIDE }));

    expect(mockOpenLogin).toHaveBeenCalledTimes(1);
    expect(moderation.onHide).not.toHaveBeenCalled();
  });

  it('blocks both entries while a broadcast is pending', () => {
    const moderation = moderationMenu({ pending: true });
    render(
      <StoryOverflowMenu
        authorName="alice"
        editHref={null}
        currentUsername="bob"
        isOwnPost={false}
        moderation={moderation}
      />,
    );
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: HIDE }));

    expect(screen.getByRole('menuitem', { name: MUTE })).toBeDisabled();
    expect(moderation.onHide).not.toHaveBeenCalled();
  });

  it('lists only "Hide comment" and "Mute" in the compact comment menu', () => {
    render(
      <StoryOverflowMenu
        compact
        authorName="alice"
        editHref={null}
        currentUsername="bob"
        isOwnPost={false}
        moderation={moderationMenu({ kind: 'comment' })}
      />,
    );
    openMenu();

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'feed_story_menu_hide_comment',
      MUTE,
    ]);
  });
});
