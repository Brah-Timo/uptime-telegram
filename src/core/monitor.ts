/**
 * Monitor — Per-site monitoring unit
 *
 * Each URL gets its own Monitor instance.
 * Extends EventEmitter3 for typed event emission.
 *
 * Events:
 *   started  — fired once when monitoring begins
 *   stopped  — fired when .stop() is called
 *   check    — fired after every check (up or down)
 *   down     — fired when site transitions to DOWN
 *   up       — fired when site transitions to UP (recovery)
 *   incident — fired when a new incident is created
 *   error    — fired on unexpected errors
 */

import { EventEmitter } from 'eventemitter3';
import { Scheduler } from './scheduler';
import { Checker } from './checker';
import { StateManager } from './state-manager';
import { NotifierFactory } from '../notifiers/notifier-factory';
import { logger } from '../utils/logger';
import type {
  FullMonitorConfig,
  MonitorStatus,
  CheckResult,
  StateChange,
  Incident,
  INotifier,
  MonitorEvents,
} from '../types';

export class Monitor extends EventEmitter<MonitorEvents> {
  public readonly url: string;
  public isRunning: boolean = false;
  public startedAt: Date | null = null;

  private readonly config: FullMonitorConfig;
  private readonly checker: Checker;
  private readonly stateManager: StateManager;
  private readonly scheduler: Scheduler;
  private readonly notifiers: INotifier[];

  constructor(config: FullMonitorConfig) {
    super();
    this.config = config;
    this.url = config.url;

    // Create sub-components
    this.checker = new Checker(config);
    this.stateManager = new StateManager(config);
    this.scheduler = new Scheduler(config.check ?? '60s');
    this.notifiers = NotifierFactory.create(config);
  }

  // ── Lifecycle ────────────────────────────────────────────────

  /**
   * Start the monitoring loop.
   */
  start(): this {
    if (this.isRunning) {
      logger.warn(`Monitor for ${this.url} is already running`);
      return this;
    }

    this.isRunning = true;
    this.startedAt = new Date();

    // Schedule the recurring check
    this.scheduler.schedule(async () => {
      await this._performCheck();
    });

    const interval = this.scheduler.intervalDescription;
    logger.info(`▶ Monitoring ${this.url} every ${interval}`);
    this.emit('started', { url: this.url, at: this.startedAt });

    return this;
  }

  /**
   * Stop the monitoring loop cleanly.
   */
  stop(): this {
    if (!this.isRunning) return this;

    this.scheduler.stop();
    this.isRunning = false;

    logger.info(`⏹ Stopped monitoring ${this.url}`);
    this.emit('stopped', { url: this.url });

    return this;
  }

  // ── Status ───────────────────────────────────────────────────

  /**
   * Returns the full current status snapshot.
   */
  getStatus(): MonitorStatus {
    return {
      url:              this.url,
      isRunning:        this.isRunning,
      state:            this.stateManager.getCurrentState(),
      uptime:           this.stateManager.getUptimePercentage(),
      lastCheck:        this.stateManager.getLastCheck(),
      startedAt:        this.startedAt,
      totalChecks:      this.stateManager.getTotalChecks(),
      incidents:        this.stateManager.getIncidents(),
      consecutiveFails: this.stateManager.getConsecutiveFails(),
      avgLatency:       this.stateManager.getAvgLatency(),
    };
  }

  // ── Internal Check Logic ─────────────────────────────────────

  private async _performCheck(): Promise<void> {
    let result: CheckResult;

    try {
      result = await this.checker.check();
    } catch (err) {
      const error = err as Error;
      logger.error(`[${this.url}] Unexpected checker error: ${error.message}`);
      this.emit('error', error);
      return;
    }

    const stateChange = this.stateManager.update(result);

    if (stateChange) {
      await this._handleStateChange(stateChange, result);
    }

    this.emit('check', {
      url: this.url,
      result,
      stateChange,
    });
  }

  private async _handleStateChange(change: StateChange, result: CheckResult): Promise<void> {
    const { from, to, incident } = change;

    logger.warn(
      `[${this.url}] State: ${from.toUpperCase()} → ${to.toUpperCase()}` +
      (change.downtimeDuration ? ` (downtime: ${this._formatMs(change.downtimeDuration)})` : ''),
    );

    if (to === 'down' && incident) {
      this.emit('down', { url: this.url, result, incident });
      this.emit('incident', incident);
      await this._notify('down', result, change, incident);
    } else if (to === 'up') {
      this.emit('up', {
        url: this.url,
        result,
        downtimeDuration: change.downtimeDuration ?? null,
      });
      await this._notify('recovery', result, change);
    }
  }

  private async _notify(
    event: 'down' | 'recovery',
    result: CheckResult,
    stateChange?: StateChange,
    incident?: Incident,
  ): Promise<void> {
    const payload = {
      url:     this.url,
      result,
      stateChange,
      incident,
      config:  this.config,
    };

    const promises = this.notifiers.map((notifier) =>
      notifier
        .send(event, payload)
        .catch((err: Error) =>
          logger.error(`Notifier [${notifier.name}] failed: ${err.message}`),
        ),
    );

    await Promise.allSettled(promises);
  }

  // ── Helpers ──────────────────────────────────────────────────

  private _formatMs(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
    return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`;
  }
}
