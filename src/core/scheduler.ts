/**
 * Scheduler — Smart interval-based task runner
 *
 * Features over plain setInterval:
 *  - Accepts human-readable intervals ('10s', '1m', '5m', '1h')
 *  - Runs callback immediately on start (first check = instant)
 *  - Prevents overlapping executions (if check takes > interval)
 *  - Warns when check duration approaches interval length
 *  - Tracks execution statistics
 *  - Uses .unref() so it won't keep Node.js alive unnecessarily
 */

import ms from 'ms';
import { logger } from '../utils/logger';

type ScheduledFn = () => Promise<void>;

export class Scheduler {
  public readonly intervalMs: number;

  private _timer: ReturnType<typeof setInterval> | null = null;
  private _isRunning: boolean = false;
  private _isExecuting: boolean = false; // prevent overlapping
  private _executeCount: number = 0;
  private _totalExecutionTime: number = 0;

  constructor(interval: string | number | undefined) {
    this.intervalMs = this._parseInterval(interval);
  }

  // ── Public ───────────────────────────────────────────────────

  /**
   * Schedule a function to run at the configured interval.
   * Fires immediately on start, then on each interval tick.
   */
  schedule(fn: ScheduledFn): void {
    if (this._isRunning) {
      logger.warn('Scheduler already running — ignoring duplicate .schedule() call');
      return;
    }

    this._isRunning = true;

    // Run immediately (no waiting for the first interval)
    setImmediate(() => this._execute(fn));

    // Then on every interval
    this._timer = setInterval(() => {
      this._execute(fn);
    }, this.intervalMs);

    // .unref() prevents the timer from keeping Node.js alive
    // when it's the only thing left in the event loop
    if (typeof this._timer.unref === 'function') {
      this._timer.unref();
    }
  }

  /**
   * Stop the scheduler cleanly.
   */
  stop(): void {
    if (this._timer !== null) {
      clearInterval(this._timer);
      this._timer = null;
    }
    this._isRunning = false;
    logger.debug(`Scheduler stopped after ${this._executeCount} executions`);
  }

  /**
   * Human-readable interval description (e.g., "30 seconds").
   */
  get intervalDescription(): string {
    const secs = this.intervalMs / 1000;
    if (secs < 60) return `${secs}s`;
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
  }

  get stats() {
    return {
      intervalMs:         this.intervalMs,
      isRunning:          this._isRunning,
      executeCount:       this._executeCount,
      avgExecutionTimeMs: this._executeCount
        ? Math.round(this._totalExecutionTime / this._executeCount)
        : 0,
    };
  }

  // ── Private ──────────────────────────────────────────────────

  private async _execute(fn: ScheduledFn): Promise<void> {
    // Skip if a previous execution is still running (overload protection)
    if (this._isExecuting) {
      logger.warn('Scheduler: previous execution still running — skipping this tick');
      return;
    }

    this._isExecuting = true;
    this._executeCount++;
    const start = Date.now();

    try {
      await fn();
    } catch (err) {
      const error = err as Error;
      logger.error(`Scheduler execution error: ${error.message}`);
    } finally {
      const duration = Date.now() - start;
      this._totalExecutionTime += duration;
      this._isExecuting = false;

      // Warn if execution time is approaching the interval (> 80%)
      if (duration > this.intervalMs * 0.8) {
        logger.warn(
          `Check took ${duration}ms — approaching interval of ${this.intervalMs}ms. ` +
          `Consider increasing the check interval.`,
        );
      }
    }
  }

  private _parseInterval(interval: string | number | undefined): number {
    if (interval === undefined || interval === null) {
      return 60_000; // Default: 1 minute
    }

    if (typeof interval === 'number') {
      return this._clampInterval(interval);
    }

    if (typeof interval === 'string') {
      // Handle plain numbers as strings like '30000'
      if (/^\d+$/.test(interval)) {
        return this._clampInterval(parseInt(interval, 10));
      }

      // Use the `ms` package for '10s', '1m', '5m', '1h', etc.
      const parsed = (ms as unknown as (s: string) => number)(interval);
      if (parsed === undefined || isNaN(parsed)) {
        throw new Error(
          `[uptime-telegram] Invalid interval: "${interval}". ` +
          `Use formats like '10s', '30s', '1m', '5m', '1h', or milliseconds as number.`,
        );
      }
      return this._clampInterval(parsed);
    }

    return 60_000;
  }

  private _clampInterval(ms: number): number {
    const MIN = 10_000; // 10 seconds absolute minimum
    if (ms < MIN) {
      logger.warn(`Interval ${ms}ms is below minimum (10s). Using 10s.`);
      return MIN;
    }
    return ms;
  }
}
