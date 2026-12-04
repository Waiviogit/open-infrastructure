'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';

import type { ChatKeyboardFit } from './use-fit-chat-to-visual-viewport';

/**
 * TEMPORARY keyboard diagnostics for in-app browsers (Hive Keychain Android): `?kbdebug=1` turns it
 * on for the session, `?kbdebug=0` off. Shows viewport, visual viewport, safe-area and composer
 * geometry plus the last events, so a phone screenshot tells what the page can see while the
 * keyboard is up. Remove once the Keychain keyboard issue is settled
 * (docs/apps/web/spec/messaging.md → "Keyboard diagnostics").
 */
const STORAGE_KEY = 'odl:messaging:kbdebug';
const QUERY_PARAM = 'kbdebug';
const MAX_EVENTS = 8;

function readDebugEnabled(): boolean {
  const param = new URLSearchParams(window.location.search).get(QUERY_PARAM);
  if (param === '1') {
    window.sessionStorage.setItem(STORAGE_KEY, '1');
  } else if (param === '0') {
    window.sessionStorage.removeItem(STORAGE_KEY);
  }
  return window.sessionStorage.getItem(STORAGE_KEY) === '1';
}

function round(value: number | undefined | null): number | null {
  return value == null ? null : Math.round(value);
}

function safeAreaInsets(probe: HTMLElement | null): string {
  if (!probe) {
    return '-';
  }
  const style = getComputedStyle(probe);
  return [
    style.paddingTop,
    style.paddingRight,
    style.paddingBottom,
    style.paddingLeft,
  ]
    .map((value) => value.replace('px', ''))
    .join('/');
}

function caretBottom(): number | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) {
    return null;
  }
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  return rect.height ? round(rect.bottom) : null;
}

function shortUserAgent(): string {
  const agent = navigator.userAgent;
  const parts = [
    agent.match(/Android [\d.]+/)?.[0] ??
      agent.match(/iPhone OS [\d_]+/)?.[0] ??
      'other OS',
    /; wv\)/.test(agent) ? 'wv' : 'browser',
    agent.match(/Chrome\/\d+/)?.[0] ?? '',
    'ReactNativeWebView' in window ? 'RN' : '',
  ];
  return parts.filter(Boolean).join(' ');
}

function span(element: Element | null | undefined): string {
  if (!element) {
    return '-';
  }
  const rect = element.getBoundingClientRect();
  return `${round(rect.top)}..${round(rect.bottom)}`;
}

/** One screen line per fact group, so the panel fits above an open keyboard. */
function takeSnapshot(
  card: HTMLElement | null,
  probe: HTMLElement | null,
  fit: ChatKeyboardFit | null,
  maxInnerHeight: number,
): string[] {
  const viewport = window.visualViewport;
  const editor = card?.querySelector('[contenteditable="true"]');
  const virtualKeyboard = (
    navigator as Navigator & {
      virtualKeyboard?: { boundingRect: DOMRect; overlaysContent: boolean };
    }
  ).virtualKeyboard;
  const focused = document.activeElement;
  const focusLabel = focused
    ? `${focused.tagName.toLowerCase()}${card?.contains(focused) ? ' in chat' : ''}`
    : 'none';
  return [
    shortUserAgent(),
    `dpr ${window.devicePixelRatio.toFixed(2)} screen ${window.screen.width}x${window.screen.height} avail ${window.screen.availHeight}`,
    `inner ${window.innerHeight} max ${maxInnerHeight} drop ${maxInnerHeight - window.innerHeight} | clientH ${document.documentElement.clientHeight} outer ${window.outerHeight}`,
    viewport
      ? `vv h ${round(viewport.height)} top ${round(viewport.offsetTop)} scale ${viewport.scale.toFixed(2)} | gap ${round(window.innerHeight - viewport.height)}`
      : 'vv none',
    `scrollY ${round(window.scrollY)} docH ${document.documentElement.scrollHeight} | screenY ${window.screenY}`,
    `safe t/r/b/l ${safeAreaInsets(probe)} | vk ${virtualKeyboard ? `h ${round(virtualKeyboard.boundingRect.height)}` : 'none'}`,
    `focus ${focusLabel} | fit ${fit ? `top ${fit.top} h ${fit.height}` : 'off'}`,
    `card ${span(card)} | composer ${span(editor?.closest('.border-t'))} | caret ${caretBottom() ?? '-'}`,
  ];
}

export function KeyboardDebugPanel({
  cardRef,
  fit,
}: {
  cardRef: RefObject<HTMLElement | null>;
  fit: ChatKeyboardFit | null;
}) {
  const [enabled, setEnabled] = useState(false);
  const [snapshot, setSnapshot] = useState<string[]>([]);
  const [events, setEvents] = useState<string[]>([]);
  const probeRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef(fit);
  fitRef.current = fit;

  useEffect(() => {
    setEnabled(readDebugEnabled());
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const started = performance.now();
    let maxInnerHeight = window.innerHeight;
    let frame = 0;

    const refresh = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        maxInnerHeight = Math.max(maxInnerHeight, window.innerHeight);
        setSnapshot(
          takeSnapshot(
            cardRef.current,
            probeRef.current,
            fitRef.current,
            maxInnerHeight,
          ),
        );
      });
    };

    const log = (name: string) => () => {
      const viewport = window.visualViewport;
      const entry = [
        `${((performance.now() - started) / 1000).toFixed(2)}s`,
        name,
        `in ${window.innerHeight}`,
        `vv ${round(viewport?.height)}@${round(viewport?.offsetTop)}`,
        `y ${round(window.scrollY)}`,
        `caret ${caretBottom() ?? '-'}`,
      ].join(' ');
      setEvents((current) => [entry, ...current].slice(0, MAX_EVENTS));
      refresh();
    };

    const listeners: [EventTarget, string, () => void][] = [
      [window, 'resize', log('win-resize')],
      [window, 'scroll', log('win-scroll')],
      [document, 'focusin', log('focusin')],
      [document, 'focusout', log('focusout')],
      [document, 'keyup', log('keyup')],
      [document, 'selectionchange', refresh],
    ];
    if (window.visualViewport) {
      listeners.push([window.visualViewport, 'resize', log('vv-resize')]);
      listeners.push([window.visualViewport, 'scroll', log('vv-scroll')]);
    }
    for (const [target, type, handler] of listeners) {
      target.addEventListener(type, handler);
    }
    const interval = window.setInterval(refresh, 500);
    refresh();
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(interval);
      for (const [target, type, handler] of listeners) {
        target.removeEventListener(type, handler);
      }
    };
  }, [cardRef, enabled]);

  if (!enabled) {
    return null;
  }

  return (
    <>
      <div
        ref={probeRef}
        aria-hidden
        className="pointer-events-none invisible fixed size-0 pb-[env(safe-area-inset-bottom)] pe-[env(safe-area-inset-right)] ps-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)]"
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-[130] max-h-[60dvh] overflow-hidden bg-bg p-1 font-mono text-caption leading-compressed text-fg"
      >
        {snapshot.map((line) => (
          <div key={line.split(' ')[0]} className="truncate">
            {line}
          </div>
        ))}
        <div className="mt-1 border-t border-border pt-1">
          {events.map((entry, index) => (
            <div key={`${index}-${entry}`} className="truncate">
              {entry}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
