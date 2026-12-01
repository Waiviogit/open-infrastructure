import { isApiKeyId } from '@opden-data-layer/clients';
import { z } from 'zod';
import { API_KEY_LABEL_MAX_LENGTH } from '../domain/api-keys';

export const createApiKeyBodySchema = z.object({
  label: z.string().trim().min(1).max(API_KEY_LABEL_MAX_LENGTH),
});

export const apiKeyParamsSchema = z.object({
  keyId: z.string().refine(isApiKeyId, { message: 'Invalid key id' }),
});

export type CreateApiKeyBody = z.infer<typeof createApiKeyBodySchema>;
export type ApiKeyParams = z.infer<typeof apiKeyParamsSchema>;
