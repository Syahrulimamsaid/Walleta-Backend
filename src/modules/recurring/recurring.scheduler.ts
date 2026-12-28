import { logger } from "../../config/logger";
import { RecurringService } from "./recurring.service";

export class RecurringScheduler {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    private readonly recurringService: RecurringService,
    private readonly intervalMs: number,
  ) {}

  start(): void {
    if (this.timer) return;
    logger.info(`Starting recurring transaction scheduler (interval: ${this.intervalMs}ms)`);
    this.timer = setInterval(() => {
      void this.tick();
    }, this.intervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      logger.info("Stopped recurring transaction scheduler");
    }
  }

  async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const result = await this.recurringService.processDueRules();
      if (result.processed > 0 || result.failed > 0) {
        logger.info("Recurring scheduler tick completed", result);
      }
    } catch (error) {
      logger.error("Recurring scheduler tick failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      this.running = false;
    }
  }
}
