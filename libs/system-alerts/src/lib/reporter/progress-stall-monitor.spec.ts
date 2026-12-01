import { ProgressStallMonitor } from './progress-stall-monitor';
import type { SystemErrorReporter } from './system-error-reporter.service';

describe('ProgressStallMonitor', () => {
  it('reports only after no progress for the stall window', () => {
    let now = 0;
    const reporter = { report: jest.fn().mockResolvedValue(undefined) };
    const monitor = new ProgressStallMonitor({
      reporter: reporter as unknown as SystemErrorReporter,
      title: 'Loop stalled',
      stallAfterMs: 60_000,
      now: () => now,
    });

    now = 30_000;
    monitor.failed(new Error('x'));
    expect(reporter.report).not.toHaveBeenCalled();

    now = 61_000;
    monitor.failed(new Error('x'), ['block 5']);
    expect(reporter.report).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'stuck-loop',
        title: 'Loop stalled',
        lines: ['No progress for 61s.', 'block 5'],
      }),
    );

    monitor.progressed();
    now = 62_000;
    monitor.failed(new Error('x'));
    expect(reporter.report).toHaveBeenCalledTimes(1);
  });

  it('is inert without a reporter', () => {
    const monitor = new ProgressStallMonitor({ reporter: null, title: 't', stallAfterMs: 0 });
    expect(() => monitor.failed(new Error('x'))).not.toThrow();
  });
});
