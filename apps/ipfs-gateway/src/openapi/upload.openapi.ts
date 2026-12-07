import { z } from 'zod';
import {
  UPLOAD_FILE_MAX_BYTES,
  UPLOAD_IMAGE_MAX_FILE_BYTES,
} from '../constants/upload.constants';
import { registry } from './registry';

const ipfsUploadResultSchema = registry.register(
  'IpfsUploadResult',
  z.object({
    cid: z.string().openapi({ description: 'IPFS content identifier (CID)' }),
    url: z.string().optional().openapi({
      description: 'Public gateway URL when IPFS_GATEWAY_URL is configured',
    }),
  }),
);

/** Either an access token / API key as bearer, or an API key in `X-API-Key`. */
const UPLOAD_SECURITY: Record<string, string[]>[] = [{ bearerAuth: [] }, { apiKeyAuth: [] }];

const uploadAccessResponses = {
  401: { description: 'Missing or invalid access token, or `API_KEY_INVALID`' },
  429: {
    description:
      'Upload limit of the account reached (`RATE_LIMIT_EXCEEDED` per minute, `QUOTA_EXCEEDED` per day); see `Retry-After`',
  },
  503: { description: '`API_KEY_CHECK_UNAVAILABLE`: the API key cannot be checked right now' },
};

registry.registerPath({
  method: 'post',
  path: '/upload/image',
  security: UPLOAD_SECURITY,
  summary: 'Upload image (converted to WebP) to IPFS',
  description:
    `Accepts multipart form field \`file\`. Max upload size is ${UPLOAD_IMAGE_MAX_FILE_BYTES / (1024 * 1024)} MiB per file. ` +
    'Image must be a supported type; server validates with sharp and stores WebP on IPFS.',
  request: {
    body: {
      content: {
        'multipart/form-data': {
          schema: z.object({
            file: z.any().openapi({
              type: 'string',
              format: 'binary',
              description: 'Image file',
            }),
          }),
        },
      },
      required: true,
    },
  },
  responses: {
    201: {
      description: 'Stored on IPFS',
      content: { 'application/json': { schema: ipfsUploadResultSchema } },
    },
    400: { description: 'Invalid or missing file' },
    413: { description: 'File exceeds maximum size (50 MiB)' },
    ...uploadAccessResponses,
  },
});

registry.registerPath({
  method: 'post',
  path: '/upload/file',
  security: UPLOAD_SECURITY,
  summary: 'Stream a binary file to IPFS (ODL envelopes)',
  description:
    'Accepts raw bytes as `application/octet-stream`. ' +
    `Max upload size is ${UPLOAD_FILE_MAX_BYTES / (1024 * 1024)} MiB per file. ` +
    'The body is streamed to IPFS without buffering the full payload in memory. ' +
    'Optional `filename` query parameter sets the MFS entry name; ' +
    'defaults to `upload-<timestamp>.bin`.',
  request: {
    query: z.object({
      filename: z
        .string()
        .optional()
        .openapi({ description: 'Desired filename stored in MFS (e.g. video.mp4)' }),
    }),
    body: {
      content: {
        'application/octet-stream': {
          schema: z.any().openapi({ type: 'string', format: 'binary', description: 'Raw file bytes' }),
        },
      },
      required: true,
    },
  },
  responses: {
    201: {
      description: 'Stored on IPFS',
      content: { 'application/json': { schema: ipfsUploadResultSchema } },
    },
    413: {
      description: `File exceeds maximum size (${UPLOAD_FILE_MAX_BYTES / (1024 * 1024)} MiB)`,
    },
    ...uploadAccessResponses,
  },
});

const uploadLimitsSchema = registry.register(
  'UploadLimits',
  z.object({
    mode: z.enum(['off', 'observe', 'enforce']).openapi({
      description: '`off`: not counted; `observe`: counted, never blocked; `enforce`: 429 over the limit',
    }),
    limits: z
      .object({ per_minute: z.number().int(), per_day: z.number().int() })
      .nullable()
      .openapi({ description: 'Per-account limits; `null` for the internal service key (unlimited)' }),
    usage: z
      .object({ minute: z.number().int(), day: z.number().int() })
      .nullable()
      .openapi({
        description:
          'Uploads counted in the current minute and UTC day; `null` for the internal key or when counters are unavailable',
      }),
    reset: z.object({
      minute_sec: z.number().int().openapi({ description: 'Seconds until the minute window resets' }),
      day_sec: z.number().int().openapi({ description: 'Seconds until the UTC day window resets' }),
    }),
  }),
);

registry.registerPath({
  method: 'get',
  path: '/upload/rate-limit/me',
  security: UPLOAD_SECURITY,
  summary: "The caller's upload limits and current usage",
  description:
    'Authenticated like an upload (access token, `opin_sk_` API key, or the internal key) and never counted. ' +
    'Read the limits here instead of hard-coding them; every counted upload also returns `RateLimit-*` headers.',
  responses: {
    200: {
      description: 'Limits, usage and window resets',
      content: { 'application/json': { schema: uploadLimitsSchema } },
    },
    401: uploadAccessResponses[401],
    503: uploadAccessResponses[503],
  },
});
