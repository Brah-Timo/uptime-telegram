import { StateManager } from '../../src/core/state-manager';
import { SiteState, DownReason } from '../../src/types';
import { makeCheckResult, MOCK_CONFIGS } from '../fixtures/mock-responses';

describe('StateManager', () => {
  let manager: StateManager;
  const config = MOCK_CONFIGS.minimal;

  beforeEach(() => {
    manager = new StateManager(config);
  });

  describe('Initial state', () => {
    it('should start as UNKNOWN', () => {
      expect(manager.getCurrentState()).toBe('unknown');
    });

    it('should have 0 total checks', () => {
      expect(manager.getTotalChecks()).toBe(0);
    });
  });

  describe('First successful check', () => {
    it('should transition from UNKNOWN to UP silently (no state change)', () => {
      const result = makeCheckResult({ state: SiteState.UP });
      const change = manager.update(result);
      expect(change).toBeNull();
      expect(manager.getCurrentState()).toBe(SiteState.UP);
    });
  });

  describe('Failure threshold (default: 2)', () => {
    beforeEach(() => {
      // Bootstrap to UP first
      manager.update(makeCheckResult({ state: SiteState.UP }));
    });

    it('should NOT trigger alert on first failure (below threshold)', () => {
      const result = makeCheckResult({
        state:  SiteState.DOWN,
        reason: DownReason.WRONG_STATUS,
      });
      const change = manager.update(result);
      expect(change).toBeNull();
      expect(manager.getCurrentState()).toBe(SiteState.UP); // still UP
    });

    it('should trigger DOWN alert on second consecutive failure', () => {
      const downResult = makeCheckResult({
        state:  SiteState.DOWN,
        reason: DownReason.TIMEOUT,
      });

      manager.update(downResult); // first fail — silent
      const change = manager.update(downResult); // second fail — ALERT

      expect(change).not.toBeNull();
      expect(change?.from).toBe(SiteState.UP);
      expect(change?.to).toBe(SiteState.DOWN);
      expect(change?.incident).toBeDefined();
      expect(manager.getCurrentState()).toBe(SiteState.DOWN);
    });

    it('should reset consecutive fails on success', () => {
      const downResult = makeCheckResult({ state: SiteState.DOWN, reason: DownReason.TIMEOUT });
      const upResult   = makeCheckResult({ state: SiteState.UP });

      manager.update(downResult); // 1 fail
      manager.update(upResult);   // success — resets count
      manager.update(downResult); // 1 fail again
      const change = manager.update(downResult); // 2nd — alert

      expect(change).not.toBeNull();
      expect(change?.to).toBe(SiteState.DOWN);
    });
  });

  describe('Recovery', () => {
    beforeEach(() => {
      // Get to DOWN state
      manager.update(makeCheckResult({ state: SiteState.UP }));
      const down = makeCheckResult({ state: SiteState.DOWN, reason: DownReason.TIMEOUT });
      manager.update(down);
      manager.update(down);
    });

    it('should recover after 1 successful check (default threshold)', () => {
      expect(manager.getCurrentState()).toBe(SiteState.DOWN);

      const upResult = makeCheckResult({ state: SiteState.UP });
      const change = manager.update(upResult);

      expect(change).not.toBeNull();
      expect(change?.from).toBe(SiteState.DOWN);
      expect(change?.to).toBe(SiteState.UP);
      expect(change?.downtimeDuration).toBeGreaterThanOrEqual(0);
      expect(manager.getCurrentState()).toBe(SiteState.UP);
    });

    it('should close the incident on recovery', () => {
      manager.update(makeCheckResult({ state: SiteState.UP }));
      const incidents = manager.getIncidents();
      expect(incidents[0].endedAt).not.toBeNull();
      expect(incidents[0].duration).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Uptime percentage', () => {
    it('should be 100% with no checks', () => {
      expect(manager.getUptimePercentage()).toBe('100.000');
    });

    it('should be 100% after only successful checks', () => {
      manager.update(makeCheckResult({ state: SiteState.UP }));
      manager.update(makeCheckResult({ state: SiteState.UP }));
      expect(manager.getUptimePercentage()).toBe('100.000');
    });

    it('should decrease with failed checks', () => {
      manager.update(makeCheckResult({ state: SiteState.UP }));
      manager.update(makeCheckResult({ state: SiteState.DOWN }));
      const pct = parseFloat(manager.getUptimePercentage());
      expect(pct).toBe(50.000);
    });
  });

  describe('Incident tracking', () => {
    it('should record incident when going DOWN', () => {
      manager.update(makeCheckResult({ state: SiteState.UP }));
      const down = makeCheckResult({ state: SiteState.DOWN, reason: DownReason.TIMEOUT });
      manager.update(down);
      manager.update(down);

      const incidents = manager.getIncidents();
      expect(incidents.length).toBe(1);
      expect(incidents[0].reason).toBe(DownReason.TIMEOUT);
      expect(incidents[0].endedAt).toBeNull(); // still ongoing
    });

    it('should return a copy of incidents array (immutable)', () => {
      const i1 = manager.getIncidents();
      const i2 = manager.getIncidents();
      expect(i1).not.toBe(i2); // different references
    });
  });
});
