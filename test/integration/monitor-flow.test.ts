/**
 * Integration test: Full monitor flow
 *
 * Tests the complete lifecycle:
 *  UP → DOWN → RECOVERY
 *
 * Uses a mock Checker (no real HTTP calls) and a mock Scheduler so we can
 * trigger checks imperatively without relying on fake-timer microtask
 * flushing behaviour (which varies between Jest versions and timer modes).
 */

import { Monitor } from '../../src/core/monitor';
import { SiteState, DownReason } from '../../src/types';
import { makeCheckResult, MOCK_CONFIGS } from '../fixtures/mock-responses';
import type { CheckResult, INotifier, NotifierEvent, NotificationPayload } from '../../src/types';

// ── Mock the Scheduler ────────────────────────────────────────────
// Capture the scheduled function so the test can call it directly.
// This removes any dependency on setImmediate / setInterval / fake timers.

let capturedScheduledFn: (() => Promise<void>) | null = null;

jest.mock('../../src/core/scheduler', () => ({
  Scheduler: jest.fn().mockImplementation(() => ({
    schedule: jest.fn().mockImplementation((fn: () => Promise<void>) => {
      capturedScheduledFn = fn;
    }),
    stop:                jest.fn(),
    intervalMs:          60_000,
    intervalDescription: '60s',
  })),
}));

// ── Mock the Checker to control results ───────────────────────────

let mockCheckResult: CheckResult = makeCheckResult();

jest.mock('../../src/core/checker', () => ({
  Checker: jest.fn().mockImplementation(() => ({
    check: jest.fn().mockImplementation(() => Promise.resolve(mockCheckResult)),
  })),
}));

// ── Mock the DNS resolver ─────────────────────────────────────────

jest.mock('../../src/utils/dns-resolver', () => ({
  DNSResolver: jest.fn().mockImplementation(() => ({
    resolve: jest.fn().mockResolvedValue({
      success:    true,
      hostname:   'test-site.example.com',
      durationMs: 5,
    }),
  })),
}));

// ── Spy notifier ──────────────────────────────────────────────────

class SpyNotifier implements INotifier {
  name = 'spy';
  events: Array<{ event: NotifierEvent; payload: NotificationPayload }> = [];

  async send(event: NotifierEvent, payload: NotificationPayload): Promise<void> {
    this.events.push({ event, payload });
  }

  clear(): void { this.events = []; }

  getEventsOfType(type: NotifierEvent): typeof this.events {
    return this.events.filter((e) => e.event === type);
  }
}

/** Run one scheduled check cycle and wait for all its promises to settle. */
async function runCheck(): Promise<void> {
  if (!capturedScheduledFn) throw new Error('Scheduler.schedule() was never called');
  await capturedScheduledFn();
}

// ── Tests ─────────────────────────────────────────────────────────

describe('Monitor — Full Flow Integration', () => {
  let monitor: Monitor;
  let spy: SpyNotifier;

  beforeEach(() => {
    capturedScheduledFn = null;
    spy = new SpyNotifier();
    mockCheckResult = makeCheckResult(); // reset to UP

    // Mock notifier factory to use our spy
    jest.spyOn(
      require('../../src/notifiers/notifier-factory').NotifierFactory,
      'create',
    ).mockReturnValue([spy]);

    monitor = new Monitor(MOCK_CONFIGS.minimal);
  });

  afterEach(() => {
    monitor.stop();
    jest.clearAllMocks();
  });

  it('should start and emit "started" event', () => {
    const startedHandler = jest.fn();
    monitor.on('started', startedHandler);

    monitor.start();

    expect(monitor.isRunning).toBe(true);
    expect(startedHandler).toHaveBeenCalledWith(
      expect.objectContaining({ url: MOCK_CONFIGS.minimal.url }),
    );
  });

  it('should emit "check" event on each check', async () => {
    const checkHandler = jest.fn();
    monitor.on('check', checkHandler);

    monitor.start();
    await runCheck();

    expect(checkHandler).toHaveBeenCalledTimes(1);
    expect(checkHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        url:         MOCK_CONFIGS.minimal.url,
        result:      expect.objectContaining({ state: SiteState.UP }),
        stateChange: null,
      }),
    );
  });

  it('should transition to DOWN after threshold failures and send notification', async () => {
    const downHandler = jest.fn();
    monitor.on('down', downHandler);

    monitor.start();
    await runCheck(); // initial UP check

    // Switch to DOWN result
    mockCheckResult = makeCheckResult({
      state:  SiteState.DOWN,
      reason: DownReason.TIMEOUT,
    });

    await runCheck(); // first failure — silent (threshold = 2)
    expect(downHandler).not.toHaveBeenCalled();

    await runCheck(); // second failure — triggers alert
    expect(downHandler).toHaveBeenCalledTimes(1);
    expect(spy.getEventsOfType('down')).toHaveLength(1);
  });

  it('should recover and send recovery notification', async () => {
    const upHandler = jest.fn();
    monitor.on('up', upHandler);

    monitor.start();
    await runCheck(); // initial UP

    // Cause downtime
    mockCheckResult = makeCheckResult({ state: SiteState.DOWN, reason: DownReason.TIMEOUT });
    await runCheck(); // fail 1 — silent
    await runCheck(); // fail 2 → DOWN

    // Recover
    mockCheckResult = makeCheckResult({ state: SiteState.UP });
    await runCheck(); // success → UP

    expect(upHandler).toHaveBeenCalledTimes(1);
    expect(spy.getEventsOfType('recovery')).toHaveLength(1);
  });

  it('should stop and emit "stopped" event', () => {
    const stoppedHandler = jest.fn();
    monitor.on('stopped', stoppedHandler);

    monitor.start();
    monitor.stop();

    expect(monitor.isRunning).toBe(false);
    expect(stoppedHandler).toHaveBeenCalled();
  });

  it('should return correct status', async () => {
    monitor.start();
    await runCheck();

    const status = monitor.getStatus();
    expect(status.url).toBe(MOCK_CONFIGS.minimal.url);
    expect(status.isRunning).toBe(true);
    expect(status).toHaveProperty('uptime');
    expect(status).toHaveProperty('incidents');
    expect(status).toHaveProperty('totalChecks');
  });
});
