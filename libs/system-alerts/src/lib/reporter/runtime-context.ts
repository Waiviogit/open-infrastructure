/**
 * Deployment metadata attached to every alert. Read from env once, in one place:
 * `DEPLOY_ENV` (staging | production, set by scripts/setup-vps.sh in the shared .env),
 * `HOSTNAME` (container id) and `APP_VERSION` (git SHA baked into the image).
 */
export function readRuntimeContext(
  env: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  const context: Record<string, string> = {};
  const entries: Array<[string, string | undefined]> = [
    ['env', env['DEPLOY_ENV']],
    ['host', env['HOSTNAME']],
    ['version', env['APP_VERSION']],
  ];
  for (const [key, value] of entries) {
    if (value) {
      context[key] = value;
    }
  }
  return context;
}
