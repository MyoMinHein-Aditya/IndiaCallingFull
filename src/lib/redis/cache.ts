import { redisConnection } from './redis';

export interface CacheMetrics {
  hits: number;
  misses: number;
  stampedePrevented: number;
  totalRequests: number;
  hitRatio: number;
  fallbackHits: number;
}

const metrics: CacheMetrics = {
  hits: 0,
  misses: 0,
  stampedePrevented: 0,
  totalRequests: 0,
  hitRatio: 0,
  fallbackHits: 0,
};

// In-flight promise registry to eliminate cache stampedes
const inFlightRequests = new Map<string, Promise<any>>();

// FORBIDDEN CACHE PATTERNS (Task 4 Compliance)
const PROHIBITED_CACHE_PATTERNS = [
  'wallet',
  'balance',
  'billing_settlement',
  'credit_deduction',
  'financial',
  'token',
  'live_call_state',
  'refresh_token',
];

export interface CacheOptions {
  ttlSeconds?: number;
  skipProhibitionCheck?: boolean;
}

export class CacheService {
  assertCacheKeyPermitted(key: string): void {
    const lower = key.toLowerCase();
    for (const forbidden of PROHIBITED_CACHE_PATTERNS) {
      if (lower.includes(forbidden)) {
        throw new Error(
          `[CACHE_VIOLATION] Prohibited caching attempt for financial or sensitive state key: "${key}". Stale caching is strictly disallowed for wallet, billing, and auth tokens.`
        );
      }
    }
  }

  /**
   * Builds a strict tenant-isolated cache key.
   * Format: ic:org:<orgId>:<namespace>:<paramHashOrString>
   */
  buildCacheKey(
    organizationId: string,
    namespace: string,
    param?: string | number | Record<string, any>
  ): string {
    let paramPart = '';
    if (param !== undefined && param !== null) {
      if (typeof param === 'object') {
        // Deterministic sorted key serialization
        paramPart = ':' + Object.keys(param)
          .sort()
          .map((k) => `${k}=${param[k]}`)
          .join('&');
      } else {
        paramPart = `:${param}`;
      }
    }
    return `ic:org:${organizationId}:${namespace}${paramPart}`;
  }

  /**
   * Global metadata cache key (e.g. business categories, provider catalogs)
   */
  buildGlobalCacheKey(namespace: string, param?: string): string {
    return param ? `ic:global:${namespace}:${param}` : `ic:global:${namespace}`;
  }

  /**
   * High-performance Cache-Aside pattern with Stampede Coalescing and In-Memory Resiliency.
   */
  async getCachedOrFetch<T>(
    key: string,
    fetcher: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<{ data: T; source: 'redis' | 'memory' | 'database'; latencyMs: number }> {
    const start = Date.now();
    const ttl = options.ttlSeconds || 30;

    if (!options.skipProhibitionCheck) {
      this.assertCacheKeyPermitted(key);
    }

    metrics.totalRequests++;

    // 1. Try Redis first if connected
    if (redisConnection.isAvailable()) {
      try {
        const cached = await redisConnection.client.get(key);
        if (cached !== null) {
          metrics.hits++;
          metrics.hitRatio = metrics.hits / metrics.totalRequests;
          return {
            data: JSON.parse(cached) as T,
            source: 'redis',
            latencyMs: Date.now() - start,
          };
        }
      } catch (err) {
        if (process.env.DEBUG_CACHE === 'true') {
          console.warn('Redis read error, falling back to in-memory:', err);
        }
      }
    }

    // 2. Check in-memory fallback cache
    const memEntry = redisConnection.memoryCache.get(key);
    if (memEntry && memEntry.expiresAt > Date.now()) {
      metrics.hits++;
      metrics.fallbackHits++;
      metrics.hitRatio = metrics.hits / metrics.totalRequests;
      return {
        data: JSON.parse(memEntry.value) as T,
        source: 'memory',
        latencyMs: Date.now() - start,
      };
    }

    // 3. Cache Miss - Handle Cache Stampede (Single-Flight Pattern)
    metrics.misses++;
    metrics.hitRatio = metrics.hits / metrics.totalRequests;

    let inFlight = inFlightRequests.get(key);
    if (inFlight) {
      metrics.stampedePrevented++;
      const sharedResult = await inFlight;
      return {
        data: sharedResult as T,
        source: 'database',
        latencyMs: Date.now() - start,
      };
    }

    // Initiate single-flight fetch
    const fetchPromise = (async () => {
      const fetchedData = await fetcher();

      // Cache in Redis if available
      const serialized = JSON.stringify(fetchedData);
      if (redisConnection.isAvailable()) {
        try {
          await redisConnection.client.setex(key, ttl, serialized);
        } catch (err) {
          // Suppress cache write error
        }
      }

      // Always cache in memory fallback
      redisConnection.memoryCache.set(key, {
        value: serialized,
        expiresAt: Date.now() + ttl * 1000,
      });

      return fetchedData;
    })();

    inFlightRequests.set(key, fetchPromise);

    try {
      const freshData = await fetchPromise;
      return {
        data: freshData,
        source: 'database',
        latencyMs: Date.now() - start,
      };
    } finally {
      inFlightRequests.delete(key);
    }
  }

  /**
   * Invalidates keys matching pattern within tenant boundary.
   */
  async invalidateTenantCache(
    organizationId: string,
    namespace?: string
  ): Promise<number> {
    const pattern = namespace
      ? `ic:org:${organizationId}:${namespace}*`
      : `ic:org:${organizationId}:*`;

    let invalidatedCount = 0;

    try {
      // Clear in-memory entries matching pattern
      for (const k of redisConnection.memoryCache.keys()) {
        if (k.startsWith(`ic:org:${organizationId}:`)) {
          if (!namespace || k.includes(`:${namespace}`)) {
            redisConnection.memoryCache.delete(k);
            invalidatedCount++;
          }
        }
      }

      // Clear Redis keys matching pattern safely using non-blocking SCAN
      if (redisConnection.isAvailable()) {
        try {
          let cursor = '0';
          do {
            const [nextCursor, matchedKeys] = await redisConnection.client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
            cursor = nextCursor;
            if (matchedKeys && matchedKeys.length > 0) {
              await redisConnection.client.del(...matchedKeys);
              invalidatedCount += matchedKeys.length;
            }
          } while (cursor !== '0');
        } catch (err) {
          if (process.env.DEBUG_CACHE === 'true') {
            console.warn('[cache] Redis invalidation skipped (Redis unavailable):', err);
          }
        }
      }
    } catch (outerErr) {
      // Defensive guard: cache invalidation must NEVER disrupt database transactions or CRUD operations
      if (process.env.DEBUG_CACHE === 'true') {
        console.warn('[cache] Invalidation caught error:', outerErr);
      }
    }

    return invalidatedCount;
  }

  getCacheMetrics(): CacheMetrics {
    return { ...metrics };
  }

  resetCacheMetrics(): void {
    metrics.hits = 0;
    metrics.misses = 0;
    metrics.stampedePrevented = 0;
    metrics.totalRequests = 0;
    metrics.hitRatio = 0;
    metrics.fallbackHits = 0;
  }
}

export const cacheService = new CacheService();
