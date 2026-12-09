import { OBJECT_TYPES } from '@opden-data-layer/core/object-type-registry';

/**
 * Wrapper object types of signed OBL offers and requests: the page carries the descriptions,
 * tags and rating, the linked OBL offers carry the signed terms.
 * @see docs/spec/obl/offer-objects.md
 */
export const SIGNED_OFFER_WRAPPER_OBJECT_TYPES = [
  OBJECT_TYPES.SIGNED_OFFER,
  OBJECT_TYPES.SIGNED_REQUEST,
] as const;

export function isSignedOfferWrapperObjectType(objectType: string): boolean {
  return (SIGNED_OFFER_WRAPPER_OBJECT_TYPES as readonly string[]).includes(objectType.trim());
}

/** Latest version of one OBL offer linked to a wrapper (query-api `linked_offers[]`). */
export type SignedOfferLinkedOfferView = {
  offer_id: string;
  version: number;
  kind: 'offer' | 'request';
  author: string;
  name: string;
  description: string | null;
  tags: string[];
  service_ref: string | null;
  legal_ref: string | null;
  terms: unknown;
  dispute_rule: 'client' | 'provider' | 'arbiter';
  arbiter: string | null;
  status: 'active' | 'retired';
  created_event_seq: string;
  transaction_id: string;
  /** The viewer is a client or provider of a contract on this offer. */
  viewer_signed: boolean;
};

/** Wrapper-only part of the object page model. */
export type SignedOfferPageView = {
  /** `agentDescription` update: what an AI agent needs to decide and to call the service. */
  agentDescription: string | null;
  linkedOffers: SignedOfferLinkedOfferView[];
  /** The viewer may rank the rating: a contract party of a linked offer, not the creator. */
  viewerCanRate: boolean;
};
