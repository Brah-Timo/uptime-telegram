import { LatencyTracker } from '../../src/utils/latency-tracker';

describe('LatencyTracker', () => {
  let tracker: LatencyTracker;

  beforeEach(() => {
    tracker = new LatencyTracker(5); // small window for testing
  });

  describe('record()', () => {
    it('should record samples', () => {
      tracker.record(100);
      tracker.record(200);
      expect(tracker.count).toBe(2);
    });

    it('should ignore negative values', () => {
      tracker.record(-1);
      expect(tracker.count).toBe(0);
    });

    it('should maintain rolling window', () => {
      for (let i = 1; i <= 10; i++) tracker.record(i * 10);
      expect(tracker.count).toBe(5); // window = 5
      expect(tracker.getMin()).toBe(60); // last 5: 60-100
    });
  });

  describe('getAverage()', () => {
    it('should return 0 for empty tracker', () => {
      expect(tracker.getAverage()).toBe(0);
    });

    it('should calculate correct average', () => {
      tracker.record(100);
      tracker.record(200);
      tracker.record(300);
      expect(tracker.getAverage()).toBe(200);
    });
  });

  describe('getMedian()', () => {
    it('should return median of odd-length array', () => {
      tracker.record(100);
      tracker.record(300);
      tracker.record(200);
      expect(tracker.getMedian()).toBe(200);
    });

    it('should return median of even-length array', () => {
      tracker.record(100);
      tracker.record(200);
      expect(tracker.getMedian()).toBe(150);
    });
  });

  describe('getP95()', () => {
    it('should return p95 latency', () => {
      // With 5 samples, p95 = last sorted value
      [100, 200, 150, 250, 1000].forEach((v) => tracker.record(v));
      expect(tracker.getP95()).toBe(1000);
    });
  });

  describe('getJitter()', () => {
    it('should return 0 for single sample', () => {
      tracker.record(100);
      expect(tracker.getJitter()).toBe(0);
    });

    it('should return max - min', () => {
      tracker.record(100);
      tracker.record(500);
      expect(tracker.getJitter()).toBe(400);
    });
  });

  describe('getStats()', () => {
    it('should return full stats object', () => {
      tracker.record(100);
      tracker.record(200);
      const stats = tracker.getStats();
      expect(stats).toHaveProperty('avg');
      expect(stats).toHaveProperty('median');
      expect(stats).toHaveProperty('p95');
      expect(stats).toHaveProperty('min');
      expect(stats).toHaveProperty('max');
      expect(stats).toHaveProperty('jitter');
      expect(stats).toHaveProperty('count');
    });
  });

  describe('reset()', () => {
    it('should clear all samples', () => {
      tracker.record(100);
      tracker.record(200);
      tracker.reset();
      expect(tracker.count).toBe(0);
      expect(tracker.getAverage()).toBe(0);
    });
  });
});
