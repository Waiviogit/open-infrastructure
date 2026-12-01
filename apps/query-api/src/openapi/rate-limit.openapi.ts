import { z } from 'zod';
import { registry } from './registry';
import { queryApiOpenApiTags } from './tags';

const rateLimitStatusSchema = registry.register(
  'RateLimitStatus',
  z.object({
    tier: z.enum(['standard', 'anon']).openapi({
      description: 'Limit tier of the account. Every account is `standard` today.',
    }),
    limits: z.object({
      per_minute: z.number().int(),
      per_day: z.number().int(),
    }),
    usage: z
      .object({
        minute: z.number().int().openapi({ description: 'Requests counted in the current minute.' }),
        day: z.number().int().openapi({ description: 'Requests counted in the current UTC day.' }),
      })
      .nullable()
      .openapi({ description: '`null` when the counters are unavailable.' }),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/query/v1/rate-limit/me',
  tags: [queryApiOpenApiTags.rateLimit],
  summary: 'Request limits and usage of the signed-in account',
  description:
    'All API keys of an account and its own access token share one quota. Usage of the internal service key is not counted. See docs/spec/rate-limiting.md.',
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Tier, limits and current usage.',
      content: { 'application/json': { schema: rateLimitStatusSchema } },
    },
    401: { description: 'Missing or invalid access token.' },
  },
});
