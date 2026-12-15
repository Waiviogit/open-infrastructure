import { z } from 'zod';

const pageFields = {
  cursor: z.string().nullable(),
  hasMore: z.boolean(),
};

export const hiddenPostsPageSchema = z.object({
  items: z.array(
    z.object({
      author: z.string(),
      permlink: z.string(),
      title: z.string().nullable(),
      hiddenAt: z.string(),
    }),
  ),
  ...pageFields,
});

export const mutedAccountsPageSchema = z.object({
  items: z.array(
    z.object({
      name: z.string(),
      avatarUrl: z.string().nullable(),
    }),
  ),
  ...pageFields,
});
