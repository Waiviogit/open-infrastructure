/** Below `lg` the profile inbox is one stacked column (matches the `lg` screen, 1024px). */
export const MESSAGING_MOBILE_VIEWPORT_QUERY = '(max-width: 1023px)';

/**
 * Below `lg`: the chat fills the space under the sticky header and is scrolled there when it opens
 * (`useScrollChatIntoViewOnOpen`). In-app browsers (Hive Keychain, Android WebViews) shrink `100dvh`
 * to the area above the keyboard, so the card shrinks with it and the compose bar stays visible.
 *
 * `lg` and up: viewport minus header and profile chrome, but never below
 * `--shell-messaging-min-height` and never taller than the space under the header, so a short
 * viewport cannot collapse the three columns to 0.
 */
const MESSAGING_VIEWPORT_HEIGHT_CLASS = [
  'h-[calc(100dvh-var(--shell-header-height,3.5rem))] max-h-[calc(100dvh-var(--shell-header-height,3.5rem))]',
  'lg:h-[max(100dvh-var(--shell-header-height,3.5rem)-var(--shell-messaging-rail-chrome,20.5rem),min(100dvh-var(--shell-header-height,3.5rem),var(--shell-messaging-min-height,16rem)))] lg:max-h-[max(100dvh-var(--shell-header-height,3.5rem)-var(--shell-messaging-rail-chrome,20.5rem),min(100dvh-var(--shell-header-height,3.5rem),var(--shell-messaging-min-height,16rem)))]',
].join(' ');

/** Side rails and the profile inbox chat share one viewport height. */
export const MESSAGING_VIEWPORT_SHELL_CLASS = [
  'flex min-h-0 flex-col overflow-hidden scroll-mt-[var(--shell-header-height,3.5rem)]',
  MESSAGING_VIEWPORT_HEIGHT_CLASS,
].join(' ');

/**
 * Maximized chat (header button): covers the whole viewport, site header included, above the sticky
 * header (`z-[70]`) and below every `ModalShell` dialog (`MODAL_Z_INDEX_DEFAULT` = 110), so send and
 * delete dialogs still open on top. `100dvh` follows an in-app browser that shrinks above the keyboard.
 */
export const MESSAGING_MAXIMIZED_SHELL_CLASS =
  'fixed inset-0 z-[100] flex h-dvh max-h-dvh flex-col overflow-hidden bg-bg lg:p-card-padding';

/** Center chat column. Inbox is not under the Posts submenu, so it matches the side rails. */
export const MESSAGING_CENTER_VIEWPORT_SHELL_CLASS = MESSAGING_VIEWPORT_SHELL_CLASS;

/** Profile messages left/right rails: same viewport height as the center chat. */
export const MESSAGING_PROFILE_SIDE_RAIL_SHELL_CLASS = MESSAGING_VIEWPORT_SHELL_CLASS;

/** Card shell inside viewport wrapper (list rail, about rail). */
export const MESSAGING_CARD_SHELL_CLASS =
  'flex h-full min-h-0 flex-col overflow-hidden rounded-card border border-border bg-bg';

/** Shared footer shell — aligns border-t across profile messaging columns (match compose bar). */
export const MESSAGING_COLUMN_FOOTER_SHELL_CLASS =
  'shrink-0 border-t border-border bg-bg px-4 py-3';

/** Inner row height inside column footers (matches compose textarea min height). */
export const MESSAGING_COLUMN_FOOTER_INNER_CLASS = 'flex min-h-[2.5rem] w-full items-center';

/** Horizontal messenger card (list + chat + optional about). */
export const MESSAGING_LAYOUT_CARD_CLASS =
  'flex h-full min-h-0 flex-row overflow-hidden rounded-card border border-border bg-bg';

/** Maximized card: edge to edge on phones, framed card on `lg` and up. */
export const MESSAGING_MAXIMIZED_CARD_CLASS =
  'flex h-full min-h-0 flex-row overflow-hidden bg-bg lg:rounded-card lg:border lg:border-border';
