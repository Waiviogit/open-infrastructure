import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '../../../..');

/**
 * Runs a sibling support script through `tsx` so workspace aliases resolve (Jest global setup and
 * teardown do not apply module mapping). Returns whether the script exited with 0.
 */
export function runSupportScript(scriptFile: string): boolean {
  const result = spawnSync(
    process.execPath,
    [
      join(REPO_ROOT, 'node_modules/tsx/dist/cli.mjs'),
      '--tsconfig',
      join(REPO_ROOT, 'tsconfig.base.json'),
      join(__dirname, scriptFile),
    ],
    { cwd: REPO_ROOT, env: process.env, stdio: 'inherit' },
  );
  return result.status === 0;
}
