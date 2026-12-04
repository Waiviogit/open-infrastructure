/**
 * @jest-environment jsdom
 */
import { render } from '@testing-library/react';
import { useRef } from 'react';

import { isScrollRestorePending } from '@/shared/presentation/navigation/scroll-memory';

import { useScrollChatIntoViewOnOpen } from './use-scroll-chat-into-view-on-open';

jest.mock('@/shared/presentation/navigation/scroll-memory', () => ({
  isScrollRestorePending: jest.fn(() => false),
}));

function ChatShell({ chatOpen }: { chatOpen: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollChatIntoViewOnOpen(ref, chatOpen);
  return <div ref={ref} />;
}

function mockViewportWidth(mobile: boolean) {
  window.matchMedia = jest.fn().mockReturnValue({ matches: mobile }) as typeof window.matchMedia;
}

describe('useScrollChatIntoViewOnOpen', () => {
  let scrollIntoView: jest.Mock;

  beforeEach(() => {
    scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    jest.mocked(isScrollRestorePending).mockReturnValue(false);
  });

  it('scrolls the chat under the header when it opens on mobile', () => {
    mockViewportWidth(true);
    render(<ChatShell chatOpen />);

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' });
  });

  it('scrolls when the mobile list switches to a thread', () => {
    mockViewportWidth(true);
    const { rerender } = render(<ChatShell chatOpen={false} />);
    expect(scrollIntoView).not.toHaveBeenCalled();

    rerender(<ChatShell chatOpen />);

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('does not scroll on desktop widths', () => {
    mockViewportWidth(false);
    render(<ChatShell chatOpen />);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('leaves a pending history restore alone', () => {
    mockViewportWidth(true);
    jest.mocked(isScrollRestorePending).mockReturnValue(true);
    render(<ChatShell chatOpen />);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
