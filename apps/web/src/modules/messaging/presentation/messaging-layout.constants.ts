/** Below `lg` the profile inbox is one stacked column (matches the `lg` screen, 1024px). */
export const MESSAGING_MOBILE_VIEWPORT_QUERY = '(max-width: 1023px)';

/**
 * A keyboard is up when the visual viewport is this much below the layout one (overlay model) or
 * the layout one this much below its keyboard-free height (resize model). Smaller changes are
 * browser toolbars.
 */
export const MESSAGING_KEYBOARD_MIN_HEIGHT_PX = 120;

/** Keyboard open / close animations end within this; the chat re-reads the viewport after it. */
export const MESSAGING_KEYBOARD_SETTLE_MS = 400;

/**
 * Document top of the phone chat list (`useFillViewportBelow`); unset, the list starts right under
 * the sticky header.
 */
export const MESSAGING_TOP_OFFSET_VAR = '--messaging-top-offset';

/**
 * `lg` and up: viewport minus header and profile chrome, but never below
 * `--shell-messaging-min-height` and never taller than the space under the header, so a short
 * viewport cannot collapse the three columns to 0.
 */
const MESSAGING_LG_HEIGHT_CLASS =
  'lg:h-[max(100dvh-var(--shell-header-height,3.5rem)-var(--shell-messaging-rail-chrome,20.5rem),min(100dvh-var(--shell-header-height,3.5rem),var(--shell-messaging-min-height,16rem)))] lg:max-h-[max(100dvh-var(--shell-header-height,3.5rem)-var(--shell-messaging-rail-chrome,20.5rem),min(100dvh-var(--shell-header-height,3.5rem),var(--shell-messaging-min-height,16rem)))]';

/**
 * Side rails, and the inbox while the chat list shows. Below `lg` the list fills the rest of the
 * screen under the profile tabs (`--messaging-top-offset`), so the page does not scroll on top of
 * the list's own scroll.
 */
export const MESSAGING_VIEWPORT_SHELL_CLASS = [
  'flex min-h-0 flex-col overflow-hidden',
  'h-[calc(100dvh-var(--messaging-top-offset,var(--shell-header-height,3.5rem)))] max-h-[calc(100dvh-var(--messaging-top-offset,var(--shell-header-height,3.5rem)))]',
  MESSAGING_LG_HEIGHT_CLASS,
].join(' ');

/**
 * Inbox with a chat open. Below `lg` the chat is its own full screen over the site header, like a
 * chat app: its header row (back, avatar, name) stays on top and the compose bar at the bottom.
 * Fixed, so neither page scroll nor the editor keeping its caret in view (Lexical scrolls the
 * window by the caret's overflow, smoothly, and the steps add up) can move it. No safe-area top
 * padding: the site has no standalone (PWA) mode, browsers report 0 there in portrait, and the
 * Android Keychain WebView reports an inset under its own toolbar that only adds an empty band.
 * `bottom-0` follows in-app browsers that shrink the layout viewport for the keyboard;
 * browsers that overlay the keyboard get the card pinned above it (`useFitChatToVisualViewport`).
 * Same tier as the maximized chat, below every `ModalShell` dialog. `lg` and up: the column shell.
 */
export const MESSAGING_CHAT_SHELL_CLASS = [
  'flex min-h-0 flex-col overflow-hidden',
  'max-lg:fixed max-lg:inset-0 max-lg:z-[100] max-lg:bg-bg',
  MESSAGING_LG_HEIGHT_CLASS,
].join(' ');

/**
 * Maximized chat (header button): covers the whole viewport, site header included, above the sticky
 * header (`z-[70]`) and below every `ModalShell` dialog (`MODAL_Z_INDEX_DEFAULT` = 110), so send and
 * delete dialogs still open on top. `100dvh` follows an in-app browser that shrinks above the keyboard.
 */
export const MESSAGING_MAXIMIZED_SHELL_CLASS =
  'fixed inset-0 z-[100] flex h-dvh max-h-dvh flex-col overflow-hidden bg-bg lg:p-card-padding';

/** Profile messages left/right rails: same viewport height as the center chat. */
export const MESSAGING_PROFILE_SIDE_RAIL_SHELL_CLASS = MESSAGING_VIEWPORT_SHELL_CLASS;

/** Card shell inside viewport wrapper (list rail, about rail). */
export const MESSAGING_CARD_SHELL_CLASS =
  'flex h-full min-h-0 flex-col overflow-hidden rounded-card border border-border bg-bg';

/** Shared footer shell — aligns border-t across profile messaging columns (match compose bar). */
export const MESSAGING_COLUMN_FOOTER_SHELL_CLASS =
  'shrink-0 border-t border-border bg-bg px-4 py-3';

/** Compose bar footer: the lg+ footer height; tighter gutters on phones leave the field wider. */
export const MESSAGING_COMPOSE_FOOTER_SHELL_CLASS =
  'shrink-0 border-t border-border bg-bg px-2 py-2 lg:px-4 lg:py-3';

/** Inner row height inside column footers (matches compose textarea min height). */
export const MESSAGING_COLUMN_FOOTER_INNER_CLASS = 'flex min-h-[2.5rem] w-full items-center';

/** Horizontal messenger card (list + chat + optional about). */
export const MESSAGING_LAYOUT_CARD_CLASS =
  'flex h-full min-h-0 flex-row overflow-hidden rounded-card border border-border bg-bg';

/**
 * Chat card while an overlaid keyboard is up on a phone: pinned to the visual viewport (`top` and
 * `height` inline), site header included, at the maximized chat's tier. The shell keeps its height
 * in the flow, so the page does not jump.
 */
export const MESSAGING_KEYBOARD_FIT_CARD_CLASS =
  'fixed inset-x-0 z-[100] flex min-h-0 flex-row overflow-hidden bg-bg';

/** Open or maximized chat: edge to edge on phones, framed card on `lg` and up. */
export const MESSAGING_EDGE_CARD_CLASS =
  'flex h-full min-h-0 flex-row overflow-hidden bg-bg lg:rounded-card lg:border lg:border-border';
