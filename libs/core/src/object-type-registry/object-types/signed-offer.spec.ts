import { UPDATE_TYPES } from '../../update-registry/update-types';
import { OBJECT_TYPE_REGISTRY } from '../object-type-registry';
import { OBJECT_TYPES } from '../object-types';
import {
  isSignedOfferWrapperType,
  signedOfferWrapperTypeForKind,
} from './signed-offer';

describe('signed offer wrapper types', () => {
  it.each([OBJECT_TYPES.SIGNED_OFFER, OBJECT_TYPES.SIGNED_REQUEST])(
    '%s links OBL offers and carries both descriptions',
    (objectType) => {
      const supported = OBJECT_TYPE_REGISTRY[objectType]?.supported_updates ?? [];
      expect(supported).toEqual(
        expect.arrayContaining([
          UPDATE_TYPES.OBL_OFFER,
          UPDATE_TYPES.DESCRIPTION,
          UPDATE_TYPES.AGENT_DESCRIPTION,
          UPDATE_TYPES.AGGREGATE_RATING,
          UPDATE_TYPES.PROVIDER,
          UPDATE_TYPES.PRICE,
        ]),
      );
    },
  );

  it('maps an offer kind to its wrapper type', () => {
    expect(signedOfferWrapperTypeForKind('offer')).toBe(OBJECT_TYPES.SIGNED_OFFER);
    expect(signedOfferWrapperTypeForKind('request')).toBe(OBJECT_TYPES.SIGNED_REQUEST);
  });

  it('recognizes only the two wrapper types', () => {
    expect(isSignedOfferWrapperType(OBJECT_TYPES.SIGNED_OFFER)).toBe(true);
    expect(isSignedOfferWrapperType(OBJECT_TYPES.SIGNED_REQUEST)).toBe(true);
    expect(isSignedOfferWrapperType(OBJECT_TYPES.SERVICE_OFFER)).toBe(false);
  });
});
