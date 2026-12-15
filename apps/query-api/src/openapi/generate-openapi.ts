import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import { registry } from './registry';
import { queryApiOpenApiTagDefinitions } from './tags';
import './objects.openapi';
import './object-updates.openapi';
import './users.openapi';
import './user-notification-settings.openapi';
import './users-social.openapi';
import './users-moderation.openapi';
import './users-favorites.openapi';
import './users-expertise.openapi';
import './feed.openapi';
import './hub-feed.openapi';
import './user-activity.openapi';
import './user-wallet.openapi';
import './user-hive-deposit.openapi';
import './user-hive-advanced-report.openapi';
import './user-waiv-advanced-report.openapi';
import './user-waiv-generated-report.openapi';
import './posts.openapi';
import './user-post-drafts.openapi';
// Activity notes are paused: not stored, listed or edited (docs/apps/query-api/spec/activity-message-notes.md).
// import './activity-message-notes.openapi';
import './categories.openapi';
import './currency.openapi';
import './waiv.openapi';
import './search.openapi';
import './places.openapi';
import './discover.openapi';
import './shop.openapi';
import './obl.openapi';
import './obl-offer-drafts.openapi';
import './rate-limit.openapi';

const RATE_LIMIT_DESCRIPTION = [
  'Requests are rate limited per account (API key or access token) or, without either, per client IP.',
  'Send an API key as `X-API-Key: opin_sk_…` (or `Authorization: Bearer opin_sk_…`); keys are created at `/api-keys` on the site.',
  'Responses carry `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset`.',
  'Over the limit: 429 with `Retry-After` and `code` `RATE_LIMIT_EXCEEDED` (per minute) or `QUOTA_EXCEEDED` (per day).',
  'An unknown or revoked key: 401 with `code` `API_KEY_INVALID`.',
].join(' ');

export function generateOpenApiDocument() {
  const base = new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Opden Data Layer — Query API',
      version: '1.0.0',
      description: `Read-side API: resolved object views, user profile reads, currency market/engine/FX reads, and authenticated post drafts.\n\n${RATE_LIMIT_DESCRIPTION}`,
    },
    servers: [{ url: '/' }],
    tags: [...queryApiOpenApiTagDefinitions],
  });
  return {
    ...base,
    components: {
      ...base.components,
      securitySchemes: {
        ...base.components?.securitySchemes,
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'Access token from auth-api (`typ: access`). Same `JWT_SECRET` as auth-api.',
        },
        apiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description:
            'Account API key (`opin_sk_…`), issued by auth-api. Optional: identifies the caller for rate limiting.',
        },
      },
    },
  };
}
