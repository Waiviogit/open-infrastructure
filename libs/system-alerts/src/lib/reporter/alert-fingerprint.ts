import { createHash } from 'node:crypto';
import type { SystemAlertError } from '../contract/system-alert';

const STACK_FRAME_PREFIX = 'at ';

function firstStackFrame(stack: string | undefined): string {
  if (!stack) {
    return '';
  }
  const frame = stack
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.startsWith(STACK_FRAME_PREFIX));
  return frame ?? '';
}

export interface AlertFingerprintInput {
  readonly source: string;
  readonly category: string;
  readonly title: string;
  readonly error?: SystemAlertError;
  /** Overrides the default identity (title + error name + first stack frame). */
  readonly fingerprintKey?: string;
}

/**
 * Stable hash of "the same failure": producer, category and either the explicit
 * key or title + error class + throwing frame. Messages are left out on purpose
 * because they often embed ids.
 */
export function computeAlertFingerprint(input: AlertFingerprintInput): string {
  const identity = input.fingerprintKey ?? [
    input.title,
    input.error?.name ?? '',
    firstStackFrame(input.error?.stack),
  ].join('|');
  return createHash('sha1')
    .update(`${input.source}|${input.category}|${identity}`)
    .digest('hex');
}
