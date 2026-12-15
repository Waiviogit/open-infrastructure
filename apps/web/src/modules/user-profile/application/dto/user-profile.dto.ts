import { z } from 'zod';

import type { UserProfileView } from '../../domain/types/user-profile-view';

export const userProfileViewSchema: z.ZodType<UserProfileView> = z.object({
  name: z.string(),
  displayName: z.string(),
  bio: z.string(),
  avatarUrl: z.string().nullable(),
  coverImageUrl: z.string().nullable(),
  followerCount: z.number().int(),
  followingCount: z.number().int(),
  postingCount: z.number().int(),
  reputation: z.number().int(),
  wobjectsWeight: z.number(),
  is_following: z.boolean(),
  viewer_bell: z.boolean(),
  muted_by_viewer: z.boolean().default(false),
  muted_by_governance: z.boolean().default(false),
});

/** `GET /users/:name/head` — the profile without viewer fields. */
export const userHeadViewSchema = z.object({
  name: z.string(),
  displayName: z.string(),
  bio: z.string(),
  avatarUrl: z.string().nullable(),
  coverImageUrl: z.string().nullable(),
  followerCount: z.number().int(),
  followingCount: z.number().int(),
  postingCount: z.number().int(),
  reputation: z.number().int(),
  wobjectsWeight: z.number(),
});

export type { UserProfileView } from '../../domain/types/user-profile-view';
