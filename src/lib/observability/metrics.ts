import { cacheService } from '../redis/cache';

export interface PerformanceHistogram {
  count: number;
  totalMs: number;
  values: number[];
  p50: number;
  p95: number;
  p99: number;
}

export interface SystemMetricsSnapshot {
  apiLatency: PerformanceHistogram;
  dbLatency: PerformanceHistogram;
  redisLatency: PerformanceHistogram;
  authFailures: number;
  duplicateRequestsPrevented: number;
  cacheHitRatio: number;
  errorCount: number;
  uptimeSeconds: number;
}

/**
 * Collects in-process performance counters. All state is private; callers record events
 * through the public methods and read a copy through getSnapshot().
 */
export class MetricsTracker {
  private static readonly MAX_SAMPLES = 500;

  private readonly startTime = Date.now();
  private readonly apiHist = MetricsTracker.createHistogram();
  private readonly dbHist = MetricsTracker.createHistogram();
  private readonly redisHist = MetricsTracker.createHistogram();
  private authFailures = 0;
  private duplicateRequestsPrevented = 0;
  private errorCount = 0;

  recordApiLatency(ms: number): void {
    this.recordValue(this.apiHist, ms);
  }

  recordDbLatency(ms: number): void {
    this.recordValue(this.dbHist, ms);
  }

  recordRedisLatency(ms: number): void {
    this.recordValue(this.redisHist, ms);
  }

  recordAuthFailure(): void {
    this.authFailures++;
  }

  recordDuplicatePrevented(): void {
    this.duplicateRequestsPrevented++;
  }

  recordError(): void {
    this.errorCount++;
  }

  getSnapshot(): SystemMetricsSnapshot {
    const cacheMetrics = cacheService.getCacheMetrics();
    return {
      apiLatency: { ...this.apiHist },
      dbLatency: { ...this.dbHist },
      redisLatency: { ...this.redisHist },
      authFailures: this.authFailures,
      duplicateRequestsPrevented: this.duplicateRequestsPrevented + cacheMetrics.stampedePrevented,
      cacheHitRatio: Math.round(cacheMetrics.hitRatio * 1000) / 1000,
      errorCount: this.errorCount,
      uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1000),
    };
  }

  private static createHistogram(): PerformanceHistogram {
    return { count: 0, totalMs: 0, values: [], p50: 0, p95: 0, p99: 0 };
  }

  private recordValue(hist: PerformanceHistogram, ms: number): void {
    hist.count++;
    hist.totalMs += ms;
    hist.values.push(ms);
    if (hist.values.length > MetricsTracker.MAX_SAMPLES) {
      hist.values.shift();
    }

    const sorted = [...hist.values].sort((a, b) => a - b);
    hist.p50 = sorted[Math.floor(sorted.length * 0.5)] || ms;
    hist.p95 = sorted[Math.floor(sorted.length * 0.95)] || ms;
    hist.p99 = sorted[Math.floor(sorted.length * 0.99)] || ms;
  }
}

export const metricsTracker = new MetricsTracker();
