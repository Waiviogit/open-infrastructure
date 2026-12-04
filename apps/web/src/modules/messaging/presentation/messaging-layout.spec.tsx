/**
 * @jest-environment jsdom
 */
import { act, fireEvent, render } from '@testing-library/react';

import { popModal, pushModal } from '@/shared/presentation/components/modal-shell-focus';

import {
  MESSAGING_CHAT_SHELL_CLASS,
  MESSAGING_KEYBOARD_FIT_CARD_CLASS,
  MESSAGING_MAXIMIZED_SHELL_CLASS,
  MESSAGING_TOP_OFFSET_VAR,
  MESSAGING_VIEWPORT_SHELL_CLASS,
} from './messaging-layout.constants';
import { MessagingLayout } from './messaging-layout';

type FakeViewport = EventTarget & { height: number; offsetTop: number };

function mockPhone(matches: boolean): void {
  window.matchMedia = jest.fn().mockReturnValue({
    matches,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }) as unknown as typeof window.matchMedia;
}

function installVisualViewport(): FakeViewport {
  const viewport = Object.assign(new EventTarget(), { height: window.innerHeight, offsetTop: 0 });
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  return viewport;
}

describe('MessagingLayout', () => {
  beforeEach(() => {
    mockPhone(false);
    global.ResizeObserver = jest.fn().mockImplementation(() => ({
      observe: jest.fn(),
      disconnect: jest.fn(),
    })) as unknown as typeof ResizeObserver;
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
      callback(0);
      return 0;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    Reflect.deleteProperty(window, 'visualViewport');
  });

  it('keeps a height floor on lg so a short viewport cannot collapse the columns', () => {
    for (const shell of [MESSAGING_VIEWPORT_SHELL_CLASS, MESSAGING_CHAT_SHELL_CLASS]) {
      expect(shell).toContain('lg:h-[max(');
      expect(shell).toContain('var(--shell-messaging-min-height,16rem)');
    }
  });

  it('fills the rest of the phone screen under the tabs while the list shows', () => {
    mockPhone(true);
    const { container } = render(
      <MessagingLayout list={<div>List</div>} chat={<div>Chat</div>} mobileView="list" />,
    );

    const shell = container.firstElementChild as HTMLElement;
    expect(shell.className).toBe(MESSAGING_VIEWPORT_SHELL_CLASS);
    expect(shell.style.getPropertyValue(MESSAGING_TOP_OFFSET_VAR)).toBe('0px');
  });

  it('opens the chat as a full screen over the site header on phones', () => {
    const { container } = render(
      <MessagingLayout list={<div>List</div>} chat={<div>Chat</div>} mobileView="chat" />,
    );

    const shell = container.firstElementChild as HTMLElement;
    expect(shell.className).toBe(MESSAGING_CHAT_SHELL_CLASS);
    expect(shell.className).toContain('max-lg:fixed');
    expect(shell.className).toContain('max-lg:inset-0');
    expect(shell.style.getPropertyValue(MESSAGING_TOP_OFFSET_VAR)).toBe('');
  });

  it('pins the chat above an overlaid keyboard while the composer has focus', () => {
    mockPhone(true);
    const viewport = installVisualViewport();
    const { container, getByRole } = render(
      <MessagingLayout chat={<input aria-label="compose" />} mobileView="chat" />,
    );
    const card = container.firstElementChild?.firstElementChild as HTMLElement;

    act(() => {
      getByRole('textbox').focus();
      viewport.height = window.innerHeight - 300;
      viewport.offsetTop = 120;
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(card.className).toBe(MESSAGING_KEYBOARD_FIT_CARD_CLASS);
    expect(card.style.top).toBe('120px');
    expect(card.style.height).toBe(`${window.innerHeight - 300}px`);

    act(() => {
      viewport.height = window.innerHeight;
      viewport.offsetTop = 0;
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(card.className).not.toBe(MESSAGING_KEYBOARD_FIT_CARD_CLASS);
    expect(card.style.top).toBe('');
  });

  it('pins the small shortfall a resizing in-app browser reports once the keyboard is up', () => {
    mockPhone(true);
    const fullHeight = window.innerHeight;
    const viewport = installVisualViewport();
    const { container, getByRole } = render(
      <MessagingLayout chat={<input aria-label="compose" />} mobileView="chat" />,
    );
    const card = container.firstElementChild?.firstElementChild as HTMLElement;

    try {
      // Hive Keychain Android: layout 760 → 477, then visual 452 at offset 3 once typing starts.
      act(() => {
        getByRole('textbox').focus();
        window.innerHeight = fullHeight - 283;
        viewport.height = window.innerHeight;
        window.dispatchEvent(new Event('resize'));
      });
      expect(card.className).not.toBe(MESSAGING_KEYBOARD_FIT_CARD_CLASS);

      act(() => {
        viewport.height = window.innerHeight - 25;
        viewport.offsetTop = 3;
        viewport.dispatchEvent(new Event('resize'));
      });
      expect(card.className).toBe(MESSAGING_KEYBOARD_FIT_CARD_CLASS);
      expect(card.style.top).toBe('3px');
      expect(card.style.height).toBe(`${window.innerHeight - 25}px`);
    } finally {
      window.innerHeight = fullHeight;
    }
  });

  it('leaves a small shortfall alone when no keyboard is up (browser toolbar)', () => {
    mockPhone(true);
    const viewport = installVisualViewport();
    const { container, getByRole } = render(
      <MessagingLayout chat={<input aria-label="compose" />} mobileView="chat" />,
    );
    const card = container.firstElementChild?.firstElementChild as HTMLElement;

    act(() => {
      getByRole('textbox').focus();
      viewport.height = window.innerHeight - 25;
      viewport.dispatchEvent(new Event('resize'));
    });

    expect(card.className).not.toBe(MESSAGING_KEYBOARD_FIT_CARD_CLASS);
  });

  it('ignores the keyboard when focus is outside the chat', () => {
    mockPhone(true);
    const viewport = installVisualViewport();
    const { container } = render(<MessagingLayout chat={<div>Chat</div>} mobileView="chat" />);
    const card = container.firstElementChild?.firstElementChild as HTMLElement;

    act(() => {
      viewport.height = window.innerHeight - 300;
      viewport.dispatchEvent(new Event('resize'));
    });

    expect(card.className).not.toBe(MESSAGING_KEYBOARD_FIT_CARD_CLASS);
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
