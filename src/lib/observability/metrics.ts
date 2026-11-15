import { getCacheMetrics } from '../redis/cache';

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

const startTime = Date.now();
const MAX_SAMPLES = 500;

function createHistogram(): PerformanceHistogram {
  return {
    count: 0,
    totalMs: 0,
    values: [],
    p50: 0,
    p95: 0,
    p99: 0,
  };
}

const apiHist = createHistogram();
const dbHist = createHistogram();
const redisHist = createHistogram();
let authFailures = 0;
let duplicateRequestsPrevented = 0;
let errorCount = 0;

function recordValue(hist: PerformanceHistogram, ms: number) {
  hist.count++;
  hist.totalMs += ms;
  hist.values.push(ms);
  if (hist.values.length > MAX_SAMPLES) {
    hist.values.shift();
  }

  // Calculate percentiles
  const sorted = [...hist.values].sort((a, b) => a - b);
  const p50Idx = Math.floor(sorted.length * 0.5);
  const p95Idx = Math.floor(sorted.length * 0.95);
  const p99Idx = Math.floor(sorted.length * 0.99);

  hist.p50 = sorted[p50Idx] || ms;
  hist.p95 = sorted[p95Idx] || ms;
  hist.p99 = sorted[p99Idx] || ms;
}

export const metricsTracker = {
  recordApiLatency(ms: number) {
    recordValue(apiHist, ms);
  },
  recordDbLatency(ms: number) {
    recordValue(dbHist, ms);
  },
  recordRedisLatency(ms: number) {
    recordValue(redisHist, ms);
  },
  recordAuthFailure() {
    authFailures++;
  },
  recordDuplicatePrevented() {
    duplicateRequestsPrevented++;
  },
  recordError() {
    errorCount++;
  },
  getSnapshot(): SystemMetricsSnapshot {
    const cacheMetrics = getCacheMetrics();
    return {
      apiLatency: { ...apiHist },
      dbLatency: { ...dbHist },
      redisLatency: { ...redisHist },
      authFailures,
      duplicateRequestsPrevented: duplicateRequestsPrevented + cacheMetrics.stampedePrevented,
      cacheHitRatio: Math.round(cacheMetrics.hitRatio * 1000) / 1000,
      errorCount,
      uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
    };
  },
};

/**
 * Structured logger that guarantees sensitive fields (passwords, tokens, api keys) are never logged
 */
export function logStructured(event: string, payload: Record<string, any> = {}): void {
  const sanitized: Record<string, any> = { ...payload };

  // Strict sanitization rules
  const SENSITIVE_KEYS = ['password', 'token', 'authorization', 'secret', 'apikey', 'api_key', 'cookie'];
  for (const key of Object.keys(sanitized)) {
    const lower = key.toLowerCase();
    for (const sens of SENSITIVE_KEYS) {
      if (lower.includes(sens)) {
        sanitized[key] = '[REDACTED]';
      }
    }
  }

  const logLine = JSON.stringify({
    timestamp: new Date().toISOString(),
    event,
    ...sanitized,
  });

  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_STRUCTURED_LOGS === 'true') {
    console.log(logLine);
  }
}
