import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import { registry } from './registry';
import './upload.openapi';
import './files.openapi';
import './content.openapi';
import './namespaces.openapi';

const UPLOAD_ACCESS_DESCRIPTION = [
  'Uploads need an account: `Authorization: Bearer <access token>`, or an API key as `X-API-Key: opin_sk_…`',
  '(or `Authorization: Bearer opin_sk_…`); keys are created at `/api-keys` on the site.',
  'Uploads are limited per account (image and file together; 5 per minute and 100 per UTC day by default).',
  'Responses carry `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset`.',
  'Over the limit: 429 with `Retry-After` and `code` `RATE_LIMIT_EXCEEDED` (per minute) or `QUOTA_EXCEEDED` (per day).',
  'An unknown or revoked key: 401 `API_KEY_INVALID`; a key that cannot be checked right now: 503 `API_KEY_CHECK_UNAVAILABLE`.',
].join(' ');

export function generateOpenApiDocument() {
  const base = new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Opden Data Layer — IPFS Gateway',
      version: '1.0.0',
      description: `Upload images (WebP) and large files to IPFS; retrieve by CID.\n\n${UPLOAD_ACCESS_DESCRIPTION}`,
    },
    servers: [{ url: '/' }],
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
          description:
            'Access token from auth-api (`typ: access`), or an account API key (`opin_sk_…`).',
        },
        apiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: 'Account API key (`opin_sk_…`), issued by auth-api.',
        },
      },
    },
  };
}
