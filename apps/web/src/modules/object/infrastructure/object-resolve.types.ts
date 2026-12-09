import { z } from 'zod';

import { projectedObjectViewSchema } from '@/modules/feed/application/dto/feed-story.dto';

import type { SignedOfferLinkedOfferView } from '../domain/signed-offer.types';

const signedOfferLinkedOfferSchema = z.object({
  offer_id: z.string(),
  version: z.number().int(),
  kind: z.enum(['offer', 'request']),
  author: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  tags: z.array(z.string()),
  service_ref: z.string().nullable(),
  legal_ref: z.string().nullable(),
  terms: z.unknown(),
  dispute_rule: z.enum(['client', 'provider', 'arbiter']),
  arbiter: z.string().nullable(),
  status: z.enum(['active', 'retired']),
  created_event_seq: z.string(),
  transaction_id: z.string(),
  viewer_signed: z.boolean(),
}) satisfies z.ZodType<SignedOfferLinkedOfferView>;

/** JSON from query-api `POST /query/v1/objects/resolve`. Preserves extra keys (e.g. hoisted `parent`). */
export const projectedObjectWithCountsSchema = projectedObjectViewSchema
  .extend({
    followers_count: z.number().int(),
    experts_count: z.number().int().default(0),
    posts_count: z.number().int().default(0),
    updates_count: z.number().int(),
    favorited_by_count: z.number().int().default(0),
    supervised_count: z.number().int().default(0),
    exclusive_count: z.number().int().default(0),
    isFavorited: z.boolean().optional().default(false),
    hasSupervisedOwnership: z.boolean().optional().default(false),
    hasExclusiveOwnership: z.boolean().optional().default(false),
    is_following: z.boolean().default(false),
    viewer_bell: z.boolean().default(false),
    update_type_counts: z.record(z.string(), z.number().int()).default({}),
    update_locales: z.array(z.string()).default([]),
    /** Only for signed offer / request wrappers. */
    linked_offers: z.array(signedOfferLinkedOfferSchema).optional(),
    viewer_can_rate: z.boolean().optional(),
  })
  .passthrough();

export type ProjectedObjectWithCountsView = z.infer<
  typeof projectedObjectWithCountsSchema
>;
