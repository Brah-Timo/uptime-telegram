/**
 * StateManager — Site state machine
 *
 * Tracks site state through the full lifecycle:
 *   unknown → up ↔ down → recovering → up
 *
 * Smart false-alarm prevention:
 *   - failureThreshold:  N consecutive failures required before declaring DOWN
 *   - recoveryThreshold: N consecutive successes required before declaring UP
 *
 * Tracks:
 *   - Current state
 *   - Consecutive fail/success counts
 *   - Total checks
 *   - Uptime percentage (rolling)
 *   - Full incident history
 *   - Average latency
 */

import { SiteState } from '../types';
import type {
  CheckResult,
  StateChange,
  Incident,
  FullMonitorConfig,
  MonitorStatus,
} from '../types';

export class StateManager {
  private readonly failureThreshold: number;
  private readonly recoveryThreshold: number;

  private _state: SiteState = SiteState.UNKNOWN;
  private _consecutiveFails: number = 0;
  private _consecutiveSuccesses: number = 0;
  private _lastCheck: CheckResult | null = null;
  private _totalChecks: number = 0;
  private _successChecks: number = 0;
  private _downSince: Date | null = null;
  private _totalDowntimeMs: number = 0;
  private _incidents: Incident[] = [];
  private _latencies: number[] = []; // rolling window

  constructor(config: FullMonitorConfig) {
    this.failureThreshold  = config.failureThreshold  ?? 2;
    this.recoveryThreshold = config.recoveryThreshold ?? 1;
  }

  // ── Public: update ───────────────────────────────────────────

  /**
   * Process a new check result and update internal state.
   * @returns StateChange if the state transitioned, null otherwise.
   */
  update(result: CheckResult): StateChange | null {
    this._totalChecks++;
    this._lastCheck = result;

    // Track latency (only for successful checks)
    if (result.latency > 0) {
      this._latencies.push(result.latency);
      if (this._latencies.length > 100) {
        this._latencies.shift(); // rolling window
      }
    }

    if ((result.state as string) === SiteState.UP || (result.state as string) === 'up') {
      this._successChecks++;
      return this._handleSuccess(result);
    } else {
      return this._handleFailure(result);
    }
  }

  // ── Public: Getters ──────────────────────────────────────────

  getCurrentState(): SiteState | 'up' | 'down' | 'unknown' {
    // Convert from UNKNOWN at startup
    if (this._state === SiteState.UNKNOWN) return 'unknown';
    return this._state;
  }

  getLastCheck(): CheckResult | null {
    return this._lastCheck;
  }

  getTotalChecks(): number {
    return this._totalChecks;
  }

  getConsecutiveFails(): number {
    return this._consecutiveFails;
  }

  getIncidents(): Incident[] {
    return [...this._incidents];
  }

  getAvgLatency(): number {
    if (this._latencies.length === 0) return 0;
    const sum = this._latencies.reduce((a, b) => a + b, 0);
    return Math.round(sum / this._latencies.length);
  }

  /**
   * Returns uptime as a percentage string (e.g., '99.987').
   * Calculated from actual check results, not time-based.
   */
  getUptimePercentage(): string {
    if (this._totalChecks === 0) return '100.000';
    const pct = (this._successChecks / this._totalChecks) * 100;
    return pct.toFixed(3);
  }

  /**
   * Total accumulated downtime in milliseconds.
   */
  getTotalDowntimeMs(): number {
    // If currently down, add current ongoing downtime
    if (this._downSince && this._state === SiteState.DOWN) {
      return this._totalDowntimeMs + (Date.now() - this._downSince.getTime());
    }
    return this._totalDowntimeMs;
  }

  /**
   * Current ongoing incident (if any).
   */
  getCurrentIncident(): Incident | null {
    if (this._state !== SiteState.DOWN) return null;
    return this._incidents.find((i) => i.endedAt === null) ?? null;
  }

  // ── Private: State Transitions ───────────────────────────────

  private _handleFailure(result: CheckResult): StateChange | null {
    this._consecutiveFails++;
    this._consecutiveSuccesses = 0;

    // Not enough failures yet — silent (avoid false alarms)
    if (this._consecutiveFails < this.failureThreshold) {
      return null;
    }

    // Already down — no state change
    if (this._state === SiteState.DOWN) {
      return null;
    }

    // ── Transition: UP → DOWN ────────────────────────────────
    const prevState = this._state;
    this._state     = SiteState.DOWN;
    this._downSince = new Date();

    const incident: Incident = {
      id:         Date.now(),
      url:        result.url,
      startedAt:  this._downSince,
      endedAt:    null,
      duration:   null,
      reason:     result.reason,
      statusCode: result.statusCode,
    };
    this._incidents.push(incident);

    return {
      from:     prevState === SiteState.UNKNOWN ? 'up' : prevState,
      to:       SiteState.DOWN,
      incident,
    };
  }

  private _handleSuccess(result: CheckResult): StateChange | null {
    this._consecutiveSuccesses++;
    this._consecutiveFails = 0;

    // First ever check — bootstrap to UP silently
    if (this._state === SiteState.UNKNOWN) {
      this._state = SiteState.UP;
      return null;
    }

    // Not enough successes yet for recovery
    if (
      this._state === SiteState.DOWN &&
      this._consecutiveSuccesses < this.recoveryThreshold
    ) {
      this._state = SiteState.RECOVERING;
      return null;
    }

    // Already UP — no state change
    if (this._state === SiteState.UP) {
      return null;
    }

    // ── Transition: DOWN → UP ────────────────────────────────
    const prevState = this._state;
    this._state = SiteState.UP;

    // Close the open incident
    let downtimeDuration: number | null = null;
    const openIncident = this._incidents.find((i) => i.endedAt === null);
    if (openIncident) {
      openIncident.endedAt  = new Date();
      openIncident.duration = openIncident.endedAt.getTime() - openIncident.startedAt.getTime();
      downtimeDuration      = openIncident.duration;
      this._totalDowntimeMs += openIncident.duration;
    }

    this._downSince = null;

    return {
      from:             prevState,
      to:               SiteState.UP,
      downtimeDuration: downtimeDuration ?? undefined,
    };
  }
}
