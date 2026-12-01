'use client';

import type { ReactNode } from 'react';

import { OptimisticNavLink } from '@/shared/presentation';

import { writeDiscoverObjectTypeCookie } from '../../domain/discover-type-cookie';

export type DiscoverTypeTabLinkProps = {
  href: string;
  label: ReactNode;
  active: boolean;
  className: string;
  /** Registry type remembered in the cookie on click; omitted for Users. */
  rememberType?: string;
  onNavigate?: () => void;
};

/**
 * One discover type entry (menu tab or More row). Same-route query change: replaces the URL
 * and keeps the scroll position.
 */
export function DiscoverTypeTabLink({
  href,
  label,
  active,
  className,
  rememberType,
  onNavigate,
}: DiscoverTypeTabLinkProps) {
  return (
    <OptimisticNavLink
      href={href}
      method="replace"
      className={className}
      aria-current={active ? 'page' : undefined}
      onClick={() => {
        if (rememberType) {
          writeDiscoverObjectTypeCookie(rememberType);
        }
        onNavigate?.();
      }}
    >
      <span className="whitespace-nowrap">{label}</span>
    </OptimisticNavLink>
  );
}
