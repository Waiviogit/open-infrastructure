import type { Translate } from '@/i18n/types';

import { objectTypeLabelKey, translateObjectType } from './object-type-label-key';

const ru: Record<string, string> = {
  object_type_signed_offer: 'подписанное предложение',
  object_type_restaurant: 'ресторан',
};
const t = ((key: string) => ru[key] ?? key) as Translate;

describe('objectTypeLabelKey', () => {
  it('returns the catalog key of a named object type', () => {
    expect(objectTypeLabelKey('restaurant')).toBe('object_type_restaurant');
    expect(objectTypeLabelKey('service_offer')).toBe(
      'object_type_service_offer',
    );
  });

  it('drops ampersands before the lookup', () => {
    expect(objectTypeLabelKey('re&staurant')).toBe('object_type_restaurant');
  });

  it('returns null when the catalog has no name for the type', () => {
    expect(objectTypeLabelKey('unknown_type')).toBeNull();
    expect(objectTypeLabelKey('')).toBeNull();
  });
});

describe('translateObjectType', () => {
  it('uses the catalog name of the type', () => {
    expect(translateObjectType(t, 'signed_offer')).toBe('подписанное предложение');
  });

  it('capitalizes the first letter for menus and card meta', () => {
    expect(translateObjectType(t, 'signed_offer', { capitalize: true, locale: 'ru-RU' })).toBe(
      'Подписанное предложение',
    );
  });

  it('falls back to the key with spaces, never underscores', () => {
    expect(translateObjectType(t, 'unknown_new_type')).toBe('unknown new type');
    expect(translateObjectType(t, 'unknown_new_type', { capitalize: true })).toBe('Unknown new type');
    expect(translateObjectType(t, '  ')).toBe('');
  });
});
