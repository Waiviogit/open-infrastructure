import {
  renderSystemAlertHtml,
  TELEGRAM_MESSAGE_MAX_CHARS,
} from './render-system-alert-html';
import type { SystemAlert } from './system-alert';

describe('renderSystemAlertHtml', () => {
  const base: SystemAlert = {
    source: 'query-api',
    severity: 'critical',
    category: 'external-api',
    title: 'openai: credential rejected (HTTP 401)',
    lines: ['Check the key'],
    occurredAt: '2026-12-01T10:00:00.000Z',
  };

  it('renders severity, source, category, title and timestamp', () => {
    const html = renderSystemAlertHtml(base);
    expect(html).toContain('🔴 <b>CRITICAL</b> · query-api · external-api');
    expect(html).toContain('<b>openai: credential rejected (HTTP 401)</b>');
    expect(html).toContain('Check the key');
    expect(html).toContain('at: <code>2026-12-01T10:00:00.000Z</code>');
  });

  it('renders legacy alerts without category', () => {
    const html = renderSystemAlertHtml({
      source: 'scheduler',
      severity: 'warn',
      title: 'System health warnings',
      lines: ['lag'],
      occurredAt: '2026-01-01T00:00:00.000Z',
    });
    expect(html.split('\n')[0]).toBe('🟡 <b>WARN</b> · scheduler');
  });

  it('escapes HTML in every user-provided field', () => {
    const html = renderSystemAlertHtml({
      ...base,
      title: '<script>',
      lines: ['a & b'],
      context: { route: '/x<y>' },
      error: { name: 'Error', message: '<b>', stack: 'at <anonymous>' },
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('a &amp; b');
    expect(html).toContain('/x&lt;y&gt;');
    expect(html).toContain('<pre>at &lt;anonymous&gt;</pre>');
  });

  it('shows the repeat count and error', () => {
    const html = renderSystemAlertHtml({
      ...base,
      repeatCount: 7,
      error: { name: 'TypeError', message: 'boom' },
    });
    expect(html).toContain('Repeated 7×');
    expect(html).toContain('<b>TypeError</b>: boom');
  });

  it('cuts a long stack to fit the Telegram limit and keeps <pre> closed', () => {
    const html = renderSystemAlertHtml({
      ...base,
      error: { name: 'Error', message: 'x', stack: '<&>'.repeat(5000) },
    });
    expect(html.length).toBeLessThanOrEqual(TELEGRAM_MESSAGE_MAX_CHARS);
    expect(html.endsWith('</pre>')).toBe(true);
    expect(html).not.toMatch(/&[a-z]*…/);
  });

  it('drops detail lines when they alone exceed the limit', () => {
    const html = renderSystemAlertHtml({
      ...base,
      lines: Array.from({ length: 30 }, () => 'y'.repeat(500)),
    });
    expect(html.length).toBeLessThanOrEqual(TELEGRAM_MESSAGE_MAX_CHARS);
    expect(html).toContain('<b>openai: credential rejected (HTTP 401)</b>');
  });
});
