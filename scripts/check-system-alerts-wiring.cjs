'use strict';

/**
 * CI / local guard: every deployed Nest app reports errors to the ops Telegram bot.
 * For each `apps/<app>/src/main.ts` that boots Nest, requires:
 *   - `SystemAlertsModule.forRoot` in `src/main.module.ts`
 *   - `reportBootstrapFailure` and `abortOnError: false` in `src/main.ts`
 *   - `useSystemAlertExceptionFilter` in `src/main.ts` for HTTP apps (`NestFactory.create`)
 *
 * Usage (repo root):
 *   pnpm check:system-alerts-wiring
 *
 * @see docs/spec/system-alerts.md
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APPS_DIR = path.join(ROOT, 'apps');

/** Apps that boot Nest but do not run on our stack. Each entry needs a reason. */
const EXEMPT_APPS = new Map([
  ['agent-wallet', 'portable bundle run on user machines; no access to the stack Redis'],
]);

function read(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null;
}

function checkApp(app) {
  const mainTs = read(path.join(APPS_DIR, app, 'src', 'main.ts'));
  if (!mainTs || !mainTs.includes('NestFactory')) {
    return [];
  }
  const mainModule = read(path.join(APPS_DIR, app, 'src', 'main.module.ts')) ?? '';
  const problems = [];
  if (!mainModule.includes('SystemAlertsModule.forRoot')) {
    problems.push('src/main.module.ts must import SystemAlertsModule.forRoot({ source })');
  }
  if (!mainTs.includes('reportBootstrapFailure')) {
    problems.push('src/main.ts must end with bootstrap().catch(... reportBootstrapFailure ...)');
  }
  if (!/abortOnError:\s*false/.test(mainTs)) {
    problems.push('src/main.ts must create Nest with { abortOnError: false }');
  }
  if (/NestFactory\.create[<(]/.test(mainTs) && !mainTs.includes('useSystemAlertExceptionFilter')) {
    problems.push('src/main.ts must call useSystemAlertExceptionFilter(app) (HTTP app)');
  }
  return problems.map((problem) => `apps/${app}: ${problem}`);
}

function main() {
  const apps = fs
    .readdirSync(APPS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !EXEMPT_APPS.has(entry.name))
    .map((entry) => entry.name);
  const problems = apps.flatMap(checkApp);
  if (problems.length > 0) {
    console.error('System alerts wiring check failed (docs/spec/system-alerts.md):');
    for (const problem of problems) {
      console.error(`  - ${problem}`);
    }
    process.exit(1);
  }
  console.log(`System alerts wiring OK (${apps.length} app dirs checked).`);
}

main();
