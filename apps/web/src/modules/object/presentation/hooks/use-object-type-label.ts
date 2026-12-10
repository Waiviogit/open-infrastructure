'use client';

import { useCallback } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';

import { translateObjectType } from '../../domain/object-type-label-key';

/**
 * Translated object type name for client components: `label('signed_offer')` → "signed offer",
 * `label('signed_offer', { capitalize: true })` → "Signed offer" (in the viewer's language).
 */
export function useObjectTypeLabel(): (
  objectType: string | null | undefined,
  options?: { capitalize?: boolean },
) => string {
  const { t, locale } = useI18n();
  return useCallback(
    (objectType, options) =>
      translateObjectType(t, objectType ?? '', { capitalize: options?.capitalize, locale }),
    [t, locale],
  );
}
