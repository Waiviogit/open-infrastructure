import type { Instrumentation } from 'next';

/**
 * Server errors → ops Telegram alerts through query-api.
 * Node runtime only; the relay module reads server env.
 * @see docs/spec/system-alerts.md
 */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }
  const { reportRequestError } = await import(
    './shared/infrastructure/system-alerts/report-request-error.server'
  );
  await reportRequestError({
    error,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
  });
};
