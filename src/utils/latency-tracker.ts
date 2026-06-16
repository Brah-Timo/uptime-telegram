/**
 * LatencyTracker — Rolling-window latency statistics
 *
 * Keeps a fixed-size window of recent latency measurements.
 * Provides average, median, p95, min, max, and jitter.
 */

export class LatencyTracker {
  private readonly windowSize: number;
  private readonly _samples: number[] = [];

  constructor(windowSize: number = 20) {
    this.windowSize = windowSize;
  }

  /**
   * Record a new latency measurement.
   */
  record(latencyMs: number): void {
    if (latencyMs < 0) return; // Ignore invalid measurements

    this._samples.push(latencyMs);
    if (this._samples.length > this.windowSize) {
      this._samples.shift();
    }
  }

  /** Arithmetic mean of the rolling window */
  getAverage(): number {
    if (this._samples.length === 0) return 0;
    const sum = this._samples.reduce((a, b) => a + b, 0);
    return Math.round(sum / this._samples.length);
  }

  /** Median latency */
  getMedian(): number {
    if (this._samples.length === 0) return 0;
    const sorted = [...this._samples].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0
      ? sorted[mid]
      : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }

  /** 95th percentile latency */
  getP95(): number {
    if (this._samples.length === 0) return 0;
    const sorted = [...this._samples].sort((a, b) => a - b);
    const idx = Math.ceil(0.95 * sorted.length) - 1;
    return sorted[Math.max(0, idx)];
  }

  /** Minimum latency in window */
  getMin(): number {
    if (this._samples.length === 0) return 0;
    return Math.min(...this._samples);
  }

  /** Maximum latency in window */
  getMax(): number {
    if (this._samples.length === 0) return 0;
    return Math.max(...this._samples);
  }

  /**
   * Jitter = difference between max and min (measure of variability).
   */
  getJitter(): number {
    return this.getMax() - this.getMin();
  }

  /**
   * Number of recorded samples in current window.
   */
  get count(): number {
    return this._samples.length;
  }

  /**
   * Full statistics snapshot.
   */
  getStats() {
    return {
      avg:    this.getAverage(),
      median: this.getMedian(),
      p95:    this.getP95(),
      min:    this.getMin(),
      max:    this.getMax(),
      jitter: this.getJitter(),
      count:  this.count,
    };
  }

  /**
   * Reset all samples.
   */
  reset(): void {
    this._samples.length = 0;
  }
}
