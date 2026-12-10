'use client';

import { $isCodeNode } from '@lexical/code';
import { $getSelection, $isRangeSelection } from 'lexical';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { MODAL_Z_INDEX_EDITOR_OVERLAY } from '@/shared/presentation';

/** Shared by the `#` object and `@` user typeahead menus of the editor. */

const MENU_MAX_HEIGHT_PX = 320;
/** Under this much room below the caret, the menu opens above it when there is more room there. */
const MENU_MIN_ROOM_BELOW_PX = 160;
const MENU_VIEWPORT_MARGIN_PX = 8;
const MENU_CARET_GAP_PX = 4;

/** `#` and `@` in code are CSS colors, anchors, decorators and emails, never a mention. */
export function $isSelectionInCodeBlock(): boolean {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) {
    return false;
  }
  const anchor = selection.anchor.getNode();
  return $isCodeNode(anchor) || anchor.getParents().some((parent) => $isCodeNode(parent));
}

/** Caret rect in the viewport; the typeahead anchor when the selection has no measurable rect. */
function caretViewportRect(fallback: HTMLElement): DOMRect {
  const selection = window.getSelection();
  if (selection && selection.rangeCount > 0) {
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    if (rect.height > 0) {
      return rect;
    }
  }
  return fallback.getBoundingClientRect();
}

/**
 * Places the menu by viewport room, not by the editor's own height: a compose pill is far
 * shorter than the menu, and a bottom-docked bar (DMs) has no room below the caret.
 */
function placeMenuInViewport(menu: HTMLElement, caret: DOMRect): void {
  const viewportHeight = window.innerHeight;
  const roomBelow = viewportHeight - caret.bottom - MENU_CARET_GAP_PX - MENU_VIEWPORT_MARGIN_PX;
  const roomAbove = caret.top - MENU_CARET_GAP_PX - MENU_VIEWPORT_MARGIN_PX;
  const openBelow = roomBelow >= MENU_MIN_ROOM_BELOW_PX || roomBelow >= roomAbove;
  const maxLeft = window.innerWidth - menu.offsetWidth - MENU_VIEWPORT_MARGIN_PX;
  menu.style.left = `${Math.max(MENU_VIEWPORT_MARGIN_PX, Math.min(caret.left, maxLeft))}px`;
  menu.style.maxHeight = `${Math.max(0, Math.min(MENU_MAX_HEIGHT_PX, openBelow ? roomBelow : roomAbove))}px`;
  menu.style.top = openBelow ? `${caret.bottom + MENU_CARET_GAP_PX}px` : '';
  menu.style.bottom = openBelow ? '' : `${viewportHeight - caret.top + MENU_CARET_GAP_PX}px`;
  menu.style.visibility = 'visible';
}

export function EditorTypeaheadMenuSurface({
  anchor,
  query,
  children,
}: {
  anchor: HTMLElement;
  /** Re-place while typing: the caret moves with the query. */
  query: string;
  children: ReactNode;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const place = () => {
      const menu = menuRef.current;
      if (menu) {
        placeMenuInViewport(menu, caretViewportRect(anchor));
      }
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [anchor, query]);

  return (
    <div
      ref={menuRef}
      className="fixed w-[min(22rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-btn border border-border bg-surface shadow-card-float"
      style={{ zIndex: MODAL_Z_INDEX_EDITOR_OVERLAY, visibility: 'hidden' }}
    >
      {children}
    </div>
  );
}

/** Debounced, abortable search for a typeahead query; below `minLength` it returns no results. */
export function useDebouncedSearch<T>(
  query: string | null,
  minLength: number,
  debounceMs: number,
  search: (q: string, signal: AbortSignal) => Promise<T[]>,
): { results: T[]; loading: boolean } {
  const [results, setResults] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query?.trim() ?? '';
    if (q.length < minLength) {
      setResults([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      void search(q, controller.signal)
        .catch(() => [] as T[])
        .then((next) => {
          if (controller.signal.aborted) {
            return;
          }
          setResults(next);
          setLoading(false);
        });
    }, debounceMs);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, minLength, debounceMs, search]);

  return { results, loading };
}
