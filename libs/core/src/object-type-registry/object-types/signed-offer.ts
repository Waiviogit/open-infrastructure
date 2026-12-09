import { UPDATE_TYPES } from '../../update-registry/update-types';
import { OBJECT_TYPES } from '../object-types';
import { ObjectTypeDefinition } from '../types';

/**
 * Fields of a signed offer / request wrapper. Only the object creator writes them
 * (chain-indexer `SignedOfferWriteGuard`); the signed part stays in OBL `obl_offers`.
 * @see docs/spec/obl/offer-objects.md
 */
const SIGNED_OFFER_SUPPORTED_UPDATES = [
  UPDATE_TYPES.STATUS,
  UPDATE_TYPES.NAME,
  UPDATE_TYPES.DESCRIPTION,
  UPDATE_TYPES.AGENT_DESCRIPTION,
  UPDATE_TYPES.IMAGE,
  UPDATE_TYPES.IMAGE_BACKGROUND,
  UPDATE_TYPES.IMAGE_GALLERY,
  UPDATE_TYPES.IMAGE_GALLERY_ITEM,
  UPDATE_TYPES.TAG_CATEGORY,
  UPDATE_TYPES.TAG_CATEGORY_ITEM,
  UPDATE_TYPES.CATEGORY,
  UPDATE_TYPES.PRICE,
  UPDATE_TYPES.PROVIDER,
  UPDATE_TYPES.AGGREGATE_RATING,
  UPDATE_TYPES.OBL_OFFER,
  UPDATE_TYPES.PIN,
  UPDATE_TYPES.REMOVE,
];

const SIGNED_OFFER_SUPPOSED_UPDATES = [
  {
    update_type: UPDATE_TYPES.TAG_CATEGORY,
    values: ['Category'],
  },
  {
    update_type: UPDATE_TYPES.AGGREGATE_RATING,
    values: ['Quality', 'Value'],
  },
];

export const SIGNED_OFFER_OBJECT_TYPE: ObjectTypeDefinition = {
  object_type: OBJECT_TYPES.SIGNED_OFFER,
  description:
    'Single-author page of an OBL offer: descriptions, tags, price and ratings around signed Commitments.',
  supported_updates: SIGNED_OFFER_SUPPORTED_UPDATES,
  supposed_updates: SIGNED_OFFER_SUPPOSED_UPDATES,
};

export const SIGNED_REQUEST_OBJECT_TYPE: ObjectTypeDefinition = {
  object_type: OBJECT_TYPES.SIGNED_REQUEST,
  description:
    'Single-author page of an OBL request: descriptions, tags, price and ratings around signed Commitments.',
  supported_updates: SIGNED_OFFER_SUPPORTED_UPDATES,
  supposed_updates: SIGNED_OFFER_SUPPOSED_UPDATES,
};

export const SIGNED_OFFER_WRAPPER_TYPES = [
  OBJECT_TYPES.SIGNED_OFFER,
  OBJECT_TYPES.SIGNED_REQUEST,
] as const;

export type SignedOfferWrapperType = (typeof SIGNED_OFFER_WRAPPER_TYPES)[number];

export function isSignedOfferWrapperType(
  objectType: string,
): objectType is SignedOfferWrapperType {
  return (SIGNED_OFFER_WRAPPER_TYPES as readonly string[]).includes(objectType);
}

/** Wrapper object type that may link an OBL offer of the given `kind`. */
export function signedOfferWrapperTypeForKind(
  kind: 'offer' | 'request',
): SignedOfferWrapperType {
  return kind === 'offer' ? OBJECT_TYPES.SIGNED_OFFER : OBJECT_TYPES.SIGNED_REQUEST;
}
