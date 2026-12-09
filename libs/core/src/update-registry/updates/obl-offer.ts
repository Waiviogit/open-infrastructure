import { z } from 'zod';
import type { UpdateDefinition } from '../types';
import { UPDATE_STRING_MAX } from '../string-limits';
import { UPDATE_TYPES } from '../update-types';

/** OBL `offer_id` as published by `offer_publish` (`obl_offers.offer_id`). */
export const oblOfferIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(UPDATE_STRING_MAX.OBL_OFFER_ID);

/**
 * Links a signed offer / request wrapper object to one OBL offer (Commitment).
 * One wrapper may link several offers; the indexer allows each offer on one wrapper only.
 */
export const UPDATE_OBL_OFFER: UpdateDefinition = {
  update_type: UPDATE_TYPES.OBL_OFFER,
  namespace: 'odl',
  localizable: false,
  description: 'OBL offer (Commitment) shown on this offer page, by offer_id.',
  value_kind: 'text',
  cardinality: 'multi',
  schema: oblOfferIdSchema,
};
