/**
 * uptime-telegram — Public API Entry Point
 *
 * Ultra-pro real-time uptime monitoring with Telegram voice alerts,
 * bot notifications, SMS fallback, dashboard, and CLI.
 *
 * @module uptime-telegram
 * @version 1.0.0
 * @license MIT
 *
 * @example
 * ```typescript
 * import uptimeTelegram from 'uptime-telegram';
 *
 * uptimeTelegram.configure({
 *   telegram: { token: process.env.TELEGRAM_BOT_TOKEN!, chatId: process.env.TELEGRAM_CHAT_ID! },
 * });
 *
 * const monitor = uptimeTelegram.monitor('https://myapp.com', { call: true, check: '30s' });
 *
 * monitor.on('down', ({ url }) => console.error('DOWN:', url));
 * monitor.on('up',   ({ url }) => console.log('RECOVERED:', url));
 * ```
 */

import * as dotenv from 'dotenv';
dotenv.config();

import { Monitor } from './core/monitor';
import { validateGlobalConfig } from './config/validator';
import { DEFAULT_CONFIG } from './config/defaults';
import { createStorage } from './storage';
import { createDashboard } from './dashboard/server';
import { logger } from './utils/logger';
import type {
  GlobalConfig,
  MonitorOptions,
  FullMonitorConfig,
  MonitorStatus,
} from './types';

// ─────────────────────────────────────────────────────────────────
// UptimeTelegram — Core Class (Singleton)
// ─────────────────────────────────────────────────────────────────

class UptimeTelegram {
  private _monitors: Map<string, Monitor> = new Map();
  private _globalConfig: Partial<GlobalConfig> = {};
  private _initialized: boolean = false;
  private _dashboardStarted: boolean = false;

  // ── Public: configure ────────────────────────────────────────

  /**
   * Set global configuration once. Must be called before `monitor()`.
   * @param config GlobalConfig — telegram token/chatId required.
   * @returns this (chainable)
   */
  configure(config: GlobalConfig): this {
    this._globalConfig = validateGlobalConfig(config);
    this._initialized = true;

    // Reconfigure logger level if specified
    if (config.logging?.level) {
      logger.level = config.logging.level;
    }

    // Auto-start dashboard if enabled
    if (config.dashboard?.enabled && !this._dashboardStarted) {
      this._startDashboard();
    }

    logger.info('uptime-telegram configured successfully');
    return this;
  }

  // ── Public: monitor ──────────────────────────────────────────

  /**
   * Start monitoring a URL. Can be called multiple times for different sites.
   * @param url Website URL (with or without https://)
   * @param options Per-monitor options (override global settings)
   * @returns Monitor instance with EventEmitter interface
   */
  monitor(url: string, options: MonitorOptions = {}): Monitor {
    if (!url) throw new Error('[uptime-telegram] URL is required');

    if (!this._initialized) {
      throw new Error(
        '[uptime-telegram] Call .configure({ telegram: { token, chatId } }) before .monitor()',
      );
    }

    const normalizedUrl = this._normalizeUrl(url);

    // Stop existing monitor for same URL if any
    if (this._monitors.has(normalizedUrl)) {
      logger.warn(`Re-creating monitor for ${normalizedUrl}`);
      this._monitors.get(normalizedUrl)!.stop();
      this._monitors.delete(normalizedUrl);
    }

    // Merge: defaults ← global ← per-monitor
    const mergedConfig: FullMonitorConfig = {
      ...(DEFAULT_CONFIG as unknown as FullMonitorConfig),
      ...this._globalConfig,
      ...options,
      url: normalizedUrl,
      telegram: {
        ...DEFAULT_CONFIG.telegram,
        ...this._globalConfig.telegram,
        ...((options as unknown as GlobalConfig).telegram ?? {}),
      },
    } as FullMonitorConfig;

    const monitorInstance = new Monitor(mergedConfig);

    // Store before starting (so status() can see it immediately)
    this._monitors.set(normalizedUrl, monitorInstance);

    monitorInstance.start();
    logger.info(`Started monitoring: ${normalizedUrl}`);

    return monitorInstance;
  }

  // ── Public: stop ─────────────────────────────────────────────

  /**
   * Stop monitoring a specific URL.
   */
  stop(url: string): this {
    const normalized = this._normalizeUrl(url);
    const mon = this._monitors.get(normalized);
    if (mon) {
      mon.stop();
      this._monitors.delete(normalized);
      logger.info(`Stopped monitoring: ${normalized}`);
    } else {
      logger.warn(`No monitor found for ${url}`);
    }
    return this;
  }

  /**
   * Stop all active monitors.
   */
  stopAll(): this {
    this._monitors.forEach((mon, url) => {
      mon.stop();
      logger.info(`Stopped monitoring: ${url}`);
    });
    this._monitors.clear();
    return this;
  }

  // ── Public: status ───────────────────────────────────────────

  /**
   * Get current status of all monitored sites.
   */
  status(): Record<string, MonitorStatus> {
    const result: Record<string, MonitorStatus> = {};
    this._monitors.forEach((mon, url) => {
      result[url] = mon.getStatus();
    });
    return result;
  }

  /**
   * Get status of a specific URL.
   */
  statusFor(url: string): MonitorStatus | null {
    const normalized = this._normalizeUrl(url);
    return this._monitors.get(normalized)?.getStatus() ?? null;
  }

  /**
   * Number of active monitors.
   */
  get monitorCount(): number {
    return this._monitors.size;
  }

  /**
   * List all monitored URLs.
   */
  get urls(): string[] {
    return Array.from(this._monitors.keys());
  }

  // ── Private helpers ──────────────────────────────────────────

  private _normalizeUrl(url: string): string {
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      return `https://${trimmed}`;
    }
    return trimmed;
  }

  private _startDashboard(): void {
    if (!this._globalConfig.dashboard?.enabled) return;
    const dashConfig = this._globalConfig.dashboard;

    createDashboard(dashConfig, () => this.status()).then((server) => {
      this._dashboardStarted = true;
      const port = dashConfig.port ?? 3001;
      logger.info(`Dashboard running at http://localhost:${port}`);
      // Keep reference so GC doesn't collect it
      (this as unknown as Record<string, unknown>)._dashboardServer = server;
    }).catch((err: Error) => {
      logger.error(`Dashboard failed to start: ${err.message}`);
    });
  }
}

// ─────────────────────────────────────────────────────────────────
// Singleton Export (default usage)
// ─────────────────────────────────────────────────────────────────

const uptimeTelegram = new UptimeTelegram();

// Also export named classes for advanced users who want multiple instances
export { UptimeTelegram, Monitor, createStorage };

// Re-export all types
export * from './types';

// Default export — the singleton instance
export default uptimeTelegram;
