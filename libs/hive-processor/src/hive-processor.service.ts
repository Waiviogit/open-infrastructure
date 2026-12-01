import {
  Inject,
  Injectable,
  OnApplicationBootstrap,
  Logger,
  Optional,
} from '@nestjs/common';
import { setTimeout } from 'node:timers/promises';
import { HiveClient } from '@opden-data-layer/clients';
import {
  ProgressStallMonitor,
  SystemErrorReporter,
} from '@opden-data-layer/system-alerts';
import { BlockCacheService } from './block-cache.service';
import { BLOCK_PARSER } from './hive-processor.options';
import type { BlockParserInterface } from './hive-processor.options';

const LOG_EVERY_N_BLOCKS = 10;
const RETRY_DELAY_MS = 2000;
/** No new block for this long (node outage, stuck parser) raises a stuck-loop alert. */
const BLOCK_LOOP_STALL_ALERT_MS = 5 * 60 * 1000;

class BlockNotAvailableError extends Error {
  constructor(blockNumber: number) {
    super(`Block ${blockNumber} not available yet`);
    this.name = BlockNotAvailableError.name;
  }
}

@Injectable()
export class HiveProcessorService implements OnApplicationBootstrap {
  private readonly logger = new Logger(HiveProcessorService.name);
  private running = true;
  private blockTimesMs: number[] = [];
  private readonly stallMonitor: ProgressStallMonitor;

  constructor(
    private readonly hiveClient: HiveClient,
    private readonly cache: BlockCacheService,
    @Inject(BLOCK_PARSER) private readonly blockParser: BlockParserInterface,
    @Optional() reporter?: SystemErrorReporter,
  ) {
    this.stallMonitor = new ProgressStallMonitor({
      reporter,
      title: 'Hive block loop stalled',
      stallAfterMs: BLOCK_LOOP_STALL_ALERT_MS,
    });
  }

  onApplicationBootstrap() {
    this.logger.log('Hive Blockchain parser started');
    void this.loop();
  }

  async loop() {
    while (this.running) {
      try {
        await this.parseNextBlock();
        this.stallMonitor.progressed();
      } catch (e) {
        if (e instanceof BlockNotAvailableError) {
          this.logger.debug(e.message);
        } else {
          this.logger.error(e);
        }
        this.stallMonitor.failed(e);
        await this.sleep(RETRY_DELAY_MS);
      }
    }
  }

  async parseNextBlock() {
    const currentBlock = await this.cache.getBlockNumber();
    const start = process.hrtime();
    await this.processBlock(currentBlock);
    const [, ns] = process.hrtime(start);
    this.recordBlockTime(currentBlock, ns / 1_000_000);
    await this.cache.setBlockNumber(currentBlock + 1);
  }

  private recordBlockTime(blockNumber: number, elapsedMs: number): void {
    this.blockTimesMs.push(elapsedMs);
    if (this.blockTimesMs.length >= LOG_EVERY_N_BLOCKS) {
      const avg =
        this.blockTimesMs.reduce((sum, t) => sum + t, 0) /
        this.blockTimesMs.length;
      this.logger.log(
        `block ${blockNumber} | avg ${avg.toFixed(2)}ms over last ${this.blockTimesMs.length} blocks`,
      );
      this.blockTimesMs = [];
    }
  }

  async processBlock(currentBlock: number) {
    const block = await this.hiveClient.getBlock(currentBlock);
    if (block && (!block.transactions || !block.transactions[0])) {
      this.logger.log(`EMPTY BLOCK: ${currentBlock}`);
      return;
    }
    if (block && block.transactions && block.transactions[0]) {
      await this.blockParser.parseBlock(block);
      return;
    }
    throw new BlockNotAvailableError(currentBlock);
  }

  stop() {
    this.running = false;
  }

  async sleep(ms: number) {
    await setTimeout(ms);
  }
}
