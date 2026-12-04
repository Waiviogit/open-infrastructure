'use client';

import { useEffect, useState, type RefObject } from 'react';

import { MESSAGING_MOBILE_VIEWPORT_QUERY } from './messaging-layout.constants';

/**
 * Document offset of the element's top on phones, so its height can be "the rest of the screen"
 * (`100dvh - offset`) and the page itself does not scroll on top of the list's own scroll. Re-read
 * when the content above changes size (tabs hydrating, rotation). `null` while inactive or on lg+.
 */
export function useFillViewportBelow(
  elementRef: RefObject<HTMLElement | null>,
  active: boolean,
): number | null {
  const [offset, setOffset] = useState<number | null>(null);

  useEffect(() => {
    if (!active) {
      setOffset(null);
      return;
    }
    const mobileQuery = window.matchMedia(MESSAGING_MOBILE_VIEWPORT_QUERY);

    const measure = () => {
      const element = elementRef.current;
      if (!element || !mobileQuery.matches) {
        setOffset(null);
        return;
      }
      const top = Math.round(element.getBoundingClientRect().top + window.scrollY);
      setOffset((current) => (current === top ? current : top));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener('resize', measure);
    mobileQuery.addEventListener('change', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      mobileQuery.removeEventListener('change', measure);
    };
  }, [active, elementRef]);

  return offset;
}
