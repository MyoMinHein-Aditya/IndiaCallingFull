import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { redis, checkRedisHealth } from '../src/lib/redis/redis.ts';
import {
  getCachedOrFetch,
  buildCacheKey,
  invalidateTenantCache,
  getCacheMetrics,
  resetCacheMetrics,
  assertCacheKeyPermitted,
} from '../src/lib/redis/cache.ts';

test('Performance Suite 1: Redis Connectivity & Health Check', async () => {
  const health = await checkRedisHealth();
  console.log(`\n📊 Redis Health: ${health.status} (${health.latencyMs}ms latency)`);
  assert.equal(health.status, 'healthy');
  assert.ok(health.latencyMs < 50, 'Redis ping latency should be sub-50ms locally');
});

test('Performance Suite 2: Cache-Aside & Latency Acceleration', async () => {
  resetCacheMetrics();
  const testKey = buildCacheKey('org_bench_1', 'stats', 'test');

  // Cold fetch (simulating DB query of 40ms)
  const coldRes = await getCachedOrFetch(
    testKey,
    async () => {
      await new Promise((r) => setTimeout(r, 40));
      return { total: 100, active: 5 };
    },
    { ttlSeconds: 10 }
  );

  assert.equal(coldRes.source, 'database');
  assert.ok(coldRes.latencyMs >= 35, `Cold fetch should reflect simulated query latency: ${coldRes.latencyMs}ms`);

  // Warm fetch (Redis Cache Hit)
  const warmRes = await getCachedOrFetch(
    testKey,
    async () => {
      throw new Error('Fetcher must not be called on cache hit!');
    },
    { ttlSeconds: 10 }
  );

  assert.equal(warmRes.source, 'redis');
  assert.deepEqual(warmRes.data, { total: 100, active: 5 });
  assert.ok(warmRes.latencyMs < 10, `Redis cache hit should be sub-10ms (got ${warmRes.latencyMs}ms)`);

  const metrics = getCacheMetrics();
  assert.equal(metrics.hits, 1);
  assert.equal(metrics.misses, 1);
  assert.equal(metrics.hitRatio, 0.5);

  // Clean up
  await redis.del(testKey);
});

test('Performance Suite 3: Single-Flight Stampede Prevention', async () => {
  resetCacheMetrics();
  const stampedeKey = buildCacheKey('org_bench_2', 'heavy_aggregate', '2026');
  await redis.del(stampedeKey);

  let fetchExecutionCount = 0;
  const heavyFetcher = async () => {
    fetchExecutionCount++;
    await new Promise((r) => setTimeout(r, 50));
    return { calculatedAt: Date.now(), result: 42 };
  };

  // Launch 10 simultaneous concurrent requests for the uncached key
  const concurrentCalls = Array.from({ length: 10 }).map(() =>
    getCachedOrFetch(stampedeKey, heavyFetcher, { ttlSeconds: 10 })
  );

  const results = await Promise.all(concurrentCalls);

  // Assert only ONE fetch execution occurred despite 10 concurrent requests
  assert.equal(
    fetchExecutionCount,
    1,
    `Cache stampede guard failed: fetcher was called ${fetchExecutionCount} times instead of exactly 1 time!`
  );

  for (const res of results) {
    assert.equal(res.data.result, 42);
  }

  const metrics = getCacheMetrics();
  assert.equal(metrics.stampedePrevented, 9, 'Should record 9 coalesced stampede requests');

  await redis.del(stampedeKey);
});

test('Performance Suite 4: Strict Multi-Tenant Cache Isolation', async () => {
  const orgAKey = buildCacheKey('org_tenant_A', 'dashboard', '30d');
  const orgBKey = buildCacheKey('org_tenant_B', 'dashboard', '30d');

  await redis.del(orgAKey);
  await redis.del(orgBKey);

  // Populate Tenant A cache
  await getCachedOrFetch(orgAKey, async () => ({ orgName: 'Singhania Hotels', calls: 50 }));
  // Populate Tenant B cache
  await getCachedOrFetch(orgBKey, async () => ({ orgName: 'Kapoor Pay', calls: 999 }));

  // Read Tenant A
  const readA = await getCachedOrFetch(orgAKey, async () => null);
  // Read Tenant B
  const readB = await getCachedOrFetch(orgBKey, async () => null);

  assert.equal(readA.data.orgName, 'Singhania Hotels');
  assert.equal(readB.data.orgName, 'Kapoor Pay');
  assert.notDeepEqual(readA.data, readB.data, 'Cross-tenant cache leakage detected!');

  // Invalidate Tenant A only
  await invalidateTenantCache('org_tenant_A');

  // Verify Tenant A is cleared while Tenant B remains intact
  const cachedA = await redis.get(orgAKey);
  const cachedB = await redis.get(orgBKey);

  assert.equal(cachedA, null, 'Tenant A cache should be wiped');
  assert.ok(cachedB !== null, 'Tenant B cache must be preserved');

  await redis.del(orgBKey);
});

test('Performance Suite 5: Task 4 Prohibited Caching Enforcement', () => {
  const prohibitedKeys = [
    'ic:org:123:wallet_balance',
    'ic:org:123:credit_deduction',
    'ic:org:123:billing_settlement_history',
    'ic:org:123:financial_ledger',
    'ic:org:123:user_session_token',
    'ic:org:123:refresh_token_vault',
  ];

  for (const key of prohibitedKeys) {
    assert.throws(
      () => assertCacheKeyPermitted(key),
      /CACHE_VIOLATION/,
      `Prohibited key '${key}' should have thrown CACHE_VIOLATION error`
    );
  }
});

test('Performance Suite 6: Dashboard Route Handler End-to-End Cache Benchmark', async () => {
  const { POST: registerHandler } = await import('../src/app/api/auth/register/route.ts');
  const { GET: dashboardSummaryHandler } = await import('../src/app/api/dashboard/summary/route.ts');
  const { GET: healthHandler } = await import('../src/app/api/health/route.ts');

  // 1. Create fresh tenant for benchmark
  const timestamp = Date.now();
  const regReq = new NextRequest('http://localhost:3000/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `bench_user_${timestamp}@enterprise.com`,
      password: 'SecurePassword123!',
      fullName: 'Bench Tester',
      organizationName: `Bench Enterprise ${timestamp}`,
      industry: 'B2B Services',
    }),
  });
  const regRes = await registerHandler(regReq);
  const cookie = regRes.cookies.get('ic_session')?.value;
  assert.ok(cookie);

  // 2. Cold Dashboard Request (MISS)
  const coldStart = Date.now();
  const coldReq = new NextRequest('http://localhost:3000/api/dashboard/summary?range=30d', {
    headers: { Cookie: `ic_session=${cookie}` },
  });
  const coldRes = await dashboardSummaryHandler(coldReq);
  const coldTime = Date.now() - coldStart;

  assert.equal(coldRes.status, 200);
  assert.equal(coldRes.headers.get('X-Cache'), 'MISS');

  // 3. Warm Dashboard Request (HIT)
  const warmStart = Date.now();
  const warmReq = new NextRequest('http://localhost:3000/api/dashboard/summary?range=30d', {
    headers: { Cookie: `ic_session=${cookie}` },
  });
  const warmRes = await dashboardSummaryHandler(warmReq);
  const warmTime = Date.now() - warmStart;

  assert.equal(warmRes.status, 200);
  assert.equal(warmRes.headers.get('X-Cache'), 'HIT');
  assert.ok(warmTime <= coldTime, `Warm request (${warmTime}ms) should be faster than cold request (${coldTime}ms)`);

  console.log(`\n⚡ Cold Dashboard Latency: ${coldTime}ms (Database)`);
  console.log(`⚡ Warm Dashboard Latency: ${warmTime}ms (Redis HIT)`);
  console.log(`⚡ Speedup: ${Math.round((coldTime / Math.max(warmTime, 1)) * 10) / 10}x`);

  // 4. Test Health Check Endpoint
  const healthReq = new NextRequest('http://localhost:3000/api/health');
  const healthRes = await healthHandler(healthReq);
  assert.equal(healthRes.status, 200);
  const healthData = await healthRes.json();
  assert.equal(healthData.status, 'healthy');
  assert.equal(healthData.components.redis.status, 'healthy');

  // Cleanly disconnect Redis and DB pool, exit test runner
  const { pool } = await import('../src/lib/db/db.ts');
  await redis.quit();
  await pool.end();
  process.exit(0);
});

