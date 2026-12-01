import { z } from 'zod';

const MAX_TITLE_CHARS = 300;
const MAX_ROUTE_CHARS = 300;
const MAX_ERROR_NAME_CHARS = 100;
const MAX_ERROR_MESSAGE_CHARS = 2000;
const MAX_STACK_CHARS = 6000;
const MAX_DIGEST_CHARS = 100;

/** Body of `POST /query/v1/internal/system-alerts` sent by the web server (`onRequestError`). */
export const webErrorReportSchema = z.object({
  title: z.string().min(1).max(MAX_TITLE_CHARS),
  method: z.string().min(1).max(16),
  routePath: z.string().max(MAX_ROUTE_CHARS),
  routeType: z.enum(['render', 'route', 'action', 'proxy']),
  error: z.object({
    name: z.string().max(MAX_ERROR_NAME_CHARS),
    message: z.string().max(MAX_ERROR_MESSAGE_CHARS),
    stack: z.string().max(MAX_STACK_CHARS).optional(),
  }),
  digest: z.string().max(MAX_DIGEST_CHARS).optional(),
});

export type WebErrorReport = z.infer<typeof webErrorReportSchema>;
