import { z } from 'zod';

import { registry } from './registry';
import { queryApiOpenApiTags } from './tags';
import { accountNameParam } from './users-social.openapi';

const MAX_PAGE = 50;

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_PAGE).optional().openapi({
    description: 'Page size (default 20).',
  }),
  cursor: z.string().optional().openapi({
    description: 'Opaque cursor: the `cursor` of the previous page.',
  }),
});

const hiddenPostsPageSchema = registry.register(
  'HiddenPostsPage',
  z.object({
    items: z.array(
      z.object({
        author: z.string(),
        permlink: z.string(),
        title: z.string().nullable().openapi({
          description:
            'Title of the indexed post; null for comments, threads and content that is not indexed.',
        }),
        hiddenAt: z.string().openapi({ description: 'ISO time of the block that carried the hide.' }),
      }),
    ),
    cursor: z.string().nullable(),
    hasMore: z.boolean(),
  }),
);

const mutedAccountsPageSchema = registry.register(
  'MutedAccountsPage',
  z.object({
    items: z.array(
      z.object({
        name: z.string(),
        avatarUrl: z.string().nullable(),
      }),
    ),
    cursor: z.string().nullable(),
    hasMore: z.boolean(),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/query/v1/users/{name}/hidden-posts',
  tags: [queryApiOpenApiTags.users],
  summary: 'List content the account has hidden',
  description:
    'Rows of `post_hides` where `hider` = name (OSL `post_hide`), most recently hidden first. Posts, comments and threads share the list; `title` comes from `posts` when the content is an indexed post. The list is not filtered by moderation. An account without hides gets an empty page.',
  request: {
    params: z.object({ name: accountNameParam }),
    query: listQuery,
  },
  responses: {
    200: {
      description: 'One page of hidden content.',
      content: { 'application/json': { schema: hiddenPostsPageSchema } },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/query/v1/users/{name}/muted',
  tags: [queryApiOpenApiTags.users],
  summary: 'List accounts the account has muted',
  description:
    'Rows of `user_account_mutes` where `muter` = name (Hive `follow` with `ignore`), by muted account name. Avatars follow the shared account avatar rule. An account without mutes gets an empty page.',
  request: {
    params: z.object({ name: accountNameParam }),
    query: listQuery,
  },
  responses: {
    200: {
      description: 'One page of muted accounts.',
      content: { 'application/json': { schema: mutedAccountsPageSchema } },
    },
  },
});
