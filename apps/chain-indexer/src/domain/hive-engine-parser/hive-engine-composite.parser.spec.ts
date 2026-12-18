import type { HiveEngineBlock } from '@opden-data-layer/clients';
import type { SystemErrorReporter } from '@opden-data-layer/system-alerts';

import { HiveEngineCompositeParser } from './hive-engine-composite.parser';
import type { HiveEngineSubParser } from './hive-engine-sub-parser.interface';

class FailingSubParser {
  parseBlock = jest.fn().mockRejectedValue(new Error('boom'));
}

const block = { blockNumber: 42 } as unknown as HiveEngineBlock;

describe('HiveEngineCompositeParser', () => {
  it('runs the next sub-parser and reports the one that failed', async () => {
    const report = jest.fn().mockResolvedValue(undefined);
    const failing = new FailingSubParser();
    const next = { parseBlock: jest.fn().mockResolvedValue(undefined) };
    const parser = new HiveEngineCompositeParser(
      [failing, next] as unknown as HiveEngineSubParser[],
      { report } as unknown as SystemErrorReporter,
    );

    await expect(parser.parseBlock(block)).resolves.toBeUndefined();

    expect(next.parseBlock).toHaveBeenCalledWith(block);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        category: 'job',
        title: 'Hive Engine block part dropped',
        context: { parser: 'FailingSubParser', block: '42' },
      }),
    );
  });
});
