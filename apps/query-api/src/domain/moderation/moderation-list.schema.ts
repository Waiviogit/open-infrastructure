import { z } from 'zod';

export const MODERATION_LIST_MAX_PAGE = 50;
const DEFAULT_PAGE = 20;

/** Query for `GET /users/:name/hidden-posts` and `GET /users/:name/muted`. */
export const moderationListQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MODERATION_LIST_MAX_PAGE)
    .optional()
    .default(DEFAULT_PAGE)
    .describe('Page size'),
  cursor: z
    .string()
    .min(1)
    .max(512)
    .optional()
    .describe('Opaque cursor: the `cursor` of the previous page'),
});

export type ModerationListQuery = z.infer<typeof moderationListQuerySchema>;
