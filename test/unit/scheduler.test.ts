import { Scheduler } from '../../src/core/scheduler';

jest.useFakeTimers({ legacyFakeTimers: true });

describe('Scheduler', () => {
  afterEach(() => {
    jest.clearAllTimers();
  });

  describe('constructor', () => {
    it('should parse string interval "10s"', () => {
      const s = new Scheduler('10s');
      expect(s.intervalMs).toBe(10_000);
    });

    it('should parse string interval "1m"', () => {
      const s = new Scheduler('1m');
      expect(s.intervalMs).toBe(60_000);
    });

    it('should parse string interval "5m"', () => {
      const s = new Scheduler('5m');
      expect(s.intervalMs).toBe(300_000);
    });

    it('should accept numeric ms', () => {
      const s = new Scheduler(30_000);
      expect(s.intervalMs).toBe(30_000);
    });

    it('should clamp to minimum 10s', () => {
      const s = new Scheduler('5s');
      expect(s.intervalMs).toBe(10_000);
    });

    it('should use 60s default when undefined', () => {
      const s = new Scheduler(undefined);
      expect(s.intervalMs).toBe(60_000);
    });

    it('should throw on invalid interval string', () => {
      expect(() => new Scheduler('invalid')).toThrow('Invalid interval');
    });
  });

  describe('schedule() and stop()', () => {
    it('should execute immediately on schedule()', () => {
      const fn = jest.fn().mockResolvedValue(undefined);
      const scheduler = new Scheduler(30_000);

      scheduler.schedule(fn);
      jest.runAllImmediates();

      expect(fn).toHaveBeenCalledTimes(1);
      scheduler.stop();
    });

    it('should execute again after interval', async () => {
      const fn = jest.fn().mockResolvedValue(undefined);
      const scheduler = new Scheduler(30_000);

      scheduler.schedule(fn);
      jest.runAllImmediates();
      await Promise.resolve(); // flush first immediate
      jest.advanceTimersByTime(30_000);
      await Promise.resolve(); // flush interval callback
      await Promise.resolve(); // flush any chained microtasks
      expect(fn).toHaveBeenCalledTimes(2);
      scheduler.stop();
    });

    it('should stop executing after stop()', async () => {
      const fn = jest.fn().mockResolvedValue(undefined);
      const scheduler = new Scheduler(30_000);

      scheduler.schedule(fn);
      jest.runAllImmediates();
      scheduler.stop();
      jest.advanceTimersByTime(90_000);

      await Promise.resolve();
      expect(fn).toHaveBeenCalledTimes(1); // only the immediate run
    });

    it('should not throw if stop() called without schedule()', () => {
      const scheduler = new Scheduler(10_000);
      expect(() => scheduler.stop()).not.toThrow();
    });
  });

  describe('intervalDescription', () => {
    it('returns seconds for < 60s', () => {
      const s = new Scheduler(30_000);
      expect(s.intervalDescription).toBe('30s');
    });

    it('returns minutes for >= 60s', () => {
      const s = new Scheduler(120_000);
      expect(s.intervalDescription).toBe('2m');
    });

    it('returns minutes and seconds for mixed', () => {
      const s = new Scheduler(90_000);
      expect(s.intervalDescription).toBe('1m 30s');
    });
  });
});
