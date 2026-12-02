import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/db';
import { redisConnection } from '@/lib/redis/redis';
import { cacheService } from '@/lib/redis/cache';
import { metricsTracker } from '@/lib/observability/metrics';

export async function GET(req: NextRequest) {
  const correlationId =
    req.headers.get('x-correlation-id') ||
    `corr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const start = Date.now();

  // 1. Check DB Health
  let dbStatus: 'healthy' | 'unhealthy' = 'healthy';
  let dbLatencyMs = 0;
  try {
    const dbStart = Date.now();
    await db.query('SELECT 1');
    dbLatencyMs = Date.now() - dbStart;
    metricsTracker.recordDbLatency(dbLatencyMs);
  } catch (err) {
    dbStatus = 'unhealthy';
  }

  // 2. Check Redis Health
  const redisHealth = await redisConnection.checkHealth();
  metricsTracker.recordRedisLatency(redisHealth.latencyMs);

  const totalDuration = Date.now() - start;
  metricsTracker.recordApiLatency(totalDuration);

  const cacheMetrics = cacheService.getCacheMetrics();
  const snapshot = metricsTracker.getSnapshot();

  const response = NextResponse.json({
    status: dbStatus === 'healthy' ? 'healthy' : 'degraded',
    correlationId,
    timestamp: new Date().toISOString(),
    components: {
      database: {
        status: dbStatus,
        latencyMs: dbLatencyMs,
      },
      redis: {
        status: redisHealth.status,
        latencyMs: redisHealth.latencyMs,
      },
      cache: {
        hitRatio: cacheMetrics.hitRatio,
        hits: cacheMetrics.hits,
        misses: cacheMetrics.misses,
        stampedePrevented: cacheMetrics.stampedePrevented,
        fallbackHits: cacheMetrics.fallbackHits,
      },
    },
    performance: {
      apiLatencyP50Ms: snapshot.apiLatency.p50,
      apiLatencyP95Ms: snapshot.apiLatency.p95,
      apiLatencyP99Ms: snapshot.apiLatency.p99,
      dbLatencyP50Ms: snapshot.dbLatency.p50,
      dbLatencyP95Ms: snapshot.dbLatency.p95,
      redisLatencyP50Ms: snapshot.redisLatency.p50,
    },
  });

  response.headers.set('x-correlation-id', correlationId);
  return response;
}
