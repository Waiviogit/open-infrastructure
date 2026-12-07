import { isApiKeyId } from '@opden-data-layer/clients';
import { z } from 'zod';
import { API_KEY_LABEL_MAX_LENGTH } from '../domain/api-keys';

export const createApiKeyBodySchema = z.object({
  label: z.string().trim().min(1).max(API_KEY_LABEL_MAX_LENGTH),
});

export const apiKeyParamsSchema = z.object({
  keyId: z.string().refine(isApiKeyId, { message: 'Invalid key id' }),
});

/** Generous upper bound: a real key is 85 characters; anything longer is rejected unparsed. */
const VERIFY_KEY_MAX_LENGTH = 256;

export const verifyApiKeyBodySchema = z.object({
  key: z.string().trim().min(1).max(VERIFY_KEY_MAX_LENGTH),
});

export type CreateApiKeyBody = z.infer<typeof createApiKeyBodySchema>;
export type ApiKeyParams = z.infer<typeof apiKeyParamsSchema>;
export type VerifyApiKeyBody = z.infer<typeof verifyApiKeyBodySchema>;
