/**
 * @jest-environment jsdom
 */
import { render } from '@testing-library/react';
import { useRef } from 'react';

import { useKeepChatInViewOnKeyboard } from './use-keep-chat-in-view-on-keyboard';

const FULL_HEIGHT = 722;
const KEYBOARD_OPEN_HEIGHT = 326;

function ChatCard() {
  const ref = useRef<HTMLDivElement>(null);
  useKeepChatInViewOnKeyboard(ref);
  return (
    <div ref={ref} data-testid="card">
      <textarea aria-label="compose" />
    </div>
  );
}

function setInnerHeight(height: number) {
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
}

function mockViewportWidth(mobile: boolean) {
  window.matchMedia = jest.fn().mockReturnValue({ matches: mobile }) as typeof window.matchMedia;
}

function resizeTo(height: number) {
  setInnerHeight(height);
  window.dispatchEvent(new Event('resize'));
}

describe('useKeepChatInViewOnKeyboard', () => {
  let scrollIntoView: jest.Mock;

  beforeEach(() => {
    scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    setInnerHeight(FULL_HEIGHT);
  });

  it('scrolls the card bottom into view when the viewport shrinks while the composer has focus', () => {
    mockViewportWidth(true);
    const { getByLabelText } = render(<ChatCard />);
    getByLabelText('compose').focus();

    resizeTo(KEYBOARD_OPEN_HEIGHT);

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'end', behavior: 'instant' });
  });

  it('does nothing when focus is outside the card', () => {
    mockViewportWidth(true);
    render(<ChatCard />);

    resizeTo(KEYBOARD_OPEN_HEIGHT);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('does nothing when the viewport grows (keyboard closed)', () => {
    mockViewportWidth(true);
    setInnerHeight(KEYBOARD_OPEN_HEIGHT);
    const { getByLabelText } = render(<ChatCard />);
    getByLabelText('compose').focus();

    resizeTo(FULL_HEIGHT);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('does nothing on desktop widths', () => {
    mockViewportWidth(false);
    const { getByLabelText } = render(<ChatCard />);
    getByLabelText('compose').focus();

    resizeTo(KEYBOARD_OPEN_HEIGHT);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
