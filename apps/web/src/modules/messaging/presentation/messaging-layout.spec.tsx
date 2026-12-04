/**
 * @jest-environment jsdom
 */
import { fireEvent, render } from '@testing-library/react';

import { popModal, pushModal } from '@/shared/presentation/components/modal-shell-focus';

import {
  MESSAGING_CENTER_VIEWPORT_SHELL_CLASS,
  MESSAGING_MAXIMIZED_SHELL_CLASS,
} from './messaging-layout.constants';
import { MessagingLayout } from './messaging-layout';

describe('MessagingLayout', () => {
  beforeEach(() => {
    window.matchMedia = jest.fn().mockReturnValue({ matches: false }) as typeof window.matchMedia;
  });

  it('keeps a height floor so a keyboard-shrunk viewport cannot collapse the chat', () => {
    expect(MESSAGING_CENTER_VIEWPORT_SHELL_CLASS).toContain('h-[max(');
    expect(MESSAGING_CENTER_VIEWPORT_SHELL_CLASS).toContain('var(--shell-messaging-min-height,16rem)');
  });

  it('uses shared viewport shell without 72vh cap', () => {
    const { container } = render(
      <MessagingLayout
        list={<div>List</div>}
        chat={<div>Chat</div>}
      />,
    );

    const shell = container.firstElementChild;
    expect(shell?.className).toContain(MESSAGING_CENTER_VIEWPORT_SHELL_CLASS);
    expect(shell?.className).not.toContain('--shell-messaging-submenu-chrome');
    expect(shell?.className).not.toMatch(/72vh/);
    expect(shell?.className).not.toMatch(/42rem/);
  });

  describe('maximized', () => {
    afterEach(() => {
      document.documentElement.classList.remove('modal-open');
    });

    it('covers the viewport, locks page scroll and shows the list beside the chat on lg', () => {
      const { container, getByText } = render(
        <MessagingLayout
          list={<div>List</div>}
          chat={<div>Chat</div>}
          mobileView="chat"
          listDesktopHidden
          maximized
        />,
      );

      expect(container.firstElementChild?.className).toBe(MESSAGING_MAXIMIZED_SHELL_CLASS);
      expect(document.documentElement.classList.contains('modal-open')).toBe(true);
      expect(getByText('List').parentElement?.className).toContain('lg:block');
    });

    it('keeps the list in the profile rail when not maximized', () => {
      const { getByText } = render(
        <MessagingLayout
          list={<div>List</div>}
          chat={<div>Chat</div>}
          mobileView="chat"
          listDesktopHidden
        />,
      );

      expect(getByText('List').parentElement?.className).toContain('lg:hidden');
    });

    it('restores on Escape', () => {
      const onExit = jest.fn();
      render(
        <MessagingLayout chat={<div>Chat</div>} maximized onExitMaximized={onExit} />,
      );

      fireEvent.keyDown(window, { key: 'Escape' });

      expect(onExit).toHaveBeenCalledTimes(1);
    });

    it('leaves Escape to a dialog opened on top of the chat', () => {
      const onExit = jest.fn();
      render(
        <MessagingLayout chat={<div>Chat</div>} maximized onExitMaximized={onExit} />,
      );
      pushModal('dialog-on-top');

      fireEvent.keyDown(window, { key: 'Escape' });
      popModal('dialog-on-top');

      expect(onExit).not.toHaveBeenCalled();
    });
  });
});
