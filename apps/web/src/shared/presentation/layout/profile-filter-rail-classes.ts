/**
 * Sticky profile side-rail panels (lg+); offset clears the app header.
 *
 * `overflow-x-hidden` is required with `overflow-y-auto`: CSS treats the other
 * axis as `auto` as well, and Windows classic scrollbars (~17px) then create a
 * horizontal bar. Overlay scrollbars (Chrome device mode) hide that.
 */
export const PROFILE_RAIL_STICKY_CLASS =
  'relative z-0 min-w-0 w-full self-start lg:sticky lg:top-[calc(var(--shell-header-height,3.5rem)+1rem)] lg:max-h-[calc(100dvh-var(--shell-header-height,3.5rem)-2rem)] lg:overflow-y-auto lg:overflow-x-hidden scrollbar-minimal';

/**
 * Profile side rail that scrolls with the page: not sticky, no height cap, no
 * inner scrollbar. For rails whose content grows past the viewport on demand
 * (wallet: actions + market card with an expanded chart + claim rewards).
 * `overflow-x-clip` clips like `hidden` without making a scroll container.
 */
export const PROFILE_RAIL_STATIC_CLASS =
  'relative z-0 min-w-0 w-full self-start overflow-x-clip';

/** @deprecated Use {@link PROFILE_RAIL_STICKY_CLASS}. */
export const PROFILE_FILTER_RAIL_STICKY_CLASS = PROFILE_RAIL_STICKY_CLASS;
