import type { SystemAlert, SystemAlertSeverity } from './system-alert';

/** Telegram `sendMessage` text limit. */
export const TELEGRAM_MESSAGE_MAX_CHARS = 4096;

const MAX_TITLE_CHARS = 300;
const MAX_LINE_CHARS = 500;
const MAX_LINES = 30;
const MAX_CONTEXT_VALUE_CHARS = 300;
const MAX_ERROR_MESSAGE_CHARS = 1000;
/** Below this many chars of room the stack is dropped instead of cut. */
const MIN_STACK_CHARS = 200;
const ELLIPSIS = '…';

const SEVERITY_ICON: Record<SystemAlertSeverity, string> = {
  critical: '🔴',
  error: '🟠',
  warn: '🟡',
  info: '🔵',
};

export function escapeTelegramHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}${ELLIPSIS}`;
}

function escapedClip(text: string, max: number): string {
  return escapeTelegramHtml(clip(text, max));
}

function headerLines(alert: SystemAlert): string[] {
  const label = [
    `${SEVERITY_ICON[alert.severity]} <b>${alert.severity.toUpperCase()}</b>`,
    escapeTelegramHtml(alert.source),
    alert.category ? escapeTelegramHtml(alert.category) : null,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');
  return [label, `<b>${escapedClip(alert.title, MAX_TITLE_CHARS)}</b>`];
}

function detailLines(alert: SystemAlert): string[] {
  const lines = alert.lines
    .slice(0, MAX_LINES)
    .map((line) => escapedClip(line, MAX_LINE_CHARS));
  if (alert.repeatCount && alert.repeatCount > 0) {
    lines.push(`<i>Repeated ${alert.repeatCount}× since the previous alert</i>`);
  }
  if (alert.error) {
    lines.push(
      `<b>${escapeTelegramHtml(alert.error.name)}</b>: ${escapedClip(alert.error.message, MAX_ERROR_MESSAGE_CHARS)}`,
    );
  }
  const context = Object.entries(alert.context ?? {}).map(
    ([key, value]) =>
      `${escapeTelegramHtml(key)}: <code>${escapedClip(value, MAX_CONTEXT_VALUE_CHARS)}</code>`,
  );
  lines.push(...context, `at: <code>${escapeTelegramHtml(alert.occurredAt)}</code>`);
  return lines;
}

/** Escaped stack cut so that its escaped form fits `budget` chars. */
function fitStack(stack: string, budget: number): string | null {
  if (budget < MIN_STACK_CHARS) {
    return null;
  }
  let raw = stack;
  let escaped = escapeTelegramHtml(raw);
  while (escaped.length > budget) {
    raw = raw.slice(0, raw.length - (escaped.length - budget) - ELLIPSIS.length);
    escaped = `${escapeTelegramHtml(raw)}${ELLIPSIS}`;
  }
  return escaped;
}

/**
 * Renders an alert as Telegram HTML (`parse_mode: 'HTML'`), never longer than
 * {@link TELEGRAM_MESSAGE_MAX_CHARS}. The stack is cut first, then detail lines.
 */
export function renderSystemAlertHtml(alert: SystemAlert): string {
  const head = headerLines(alert);
  const details = detailLines(alert);
  let text = [...head, ...details].join('\n');
  while (text.length > TELEGRAM_MESSAGE_MAX_CHARS && details.length > 0) {
    details.pop();
    text = [...head, ...details, ELLIPSIS].join('\n');
  }
  const stack = alert.error?.stack;
  if (!stack) {
    return text;
  }
  const preWrapper = '\n<pre></pre>';
  const fitted = fitStack(
    stack,
    TELEGRAM_MESSAGE_MAX_CHARS - text.length - preWrapper.length,
  );
  return fitted ? `${text}\n<pre>${fitted}</pre>` : text;
}
