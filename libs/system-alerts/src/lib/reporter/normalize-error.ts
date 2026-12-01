import type { SystemAlertError } from '../contract/system-alert';
import {
  SYSTEM_ALERT_MAX_MESSAGE_CHARS,
  SYSTEM_ALERT_MAX_STACK_CHARS,
} from './system-alerts.constants';

const MAX_CAUSE_DEPTH = 3;

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

function stackWithCauses(error: Error): string | undefined {
  const parts: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth <= MAX_CAUSE_DEPTH && current instanceof Error; depth++) {
    const text = current.stack ?? `${current.name}: ${current.message}`;
    parts.push(depth === 0 ? text : `Caused by: ${text}`);
    current = (current as Error & { cause?: unknown }).cause;
  }
  return parts.length > 0 ? parts.join('\n') : undefined;
}

function describeNonError(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

/** Turns anything thrown into a bounded `{ name, message, stack }`. */
export function normalizeError(error: unknown): SystemAlertError {
  if (error instanceof Error) {
    const stack = stackWithCauses(error);
    return {
      name: error.name || 'Error',
      message: clip(error.message, SYSTEM_ALERT_MAX_MESSAGE_CHARS),
      ...(stack ? { stack: clip(stack, SYSTEM_ALERT_MAX_STACK_CHARS) } : {}),
    };
  }
  return {
    name: 'NonError',
    message: clip(describeNonError(error), SYSTEM_ALERT_MAX_MESSAGE_CHARS),
  };
}
