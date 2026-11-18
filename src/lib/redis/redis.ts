import Redis from 'ioredis';

const hasConfiguredRedis = Boolean(process.env.REDIS_URL);
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const isLocalhostRedis = REDIS_URL.includes('localhost') || REDIS_URL.includes('127.0.0.1');
const isProdWithoutRedis = process.env.NODE_ENV === 'production' && (!hasConfiguredRedis || isLocalhostRedis);

declare global {
  // eslint-disable-next-line no-var
  var __redisClient: Redis | undefined;
  // eslint-disable-next-line no-var
  var __memoryCache: Map<string, { value: string; expiresAt: number }> | undefined;
}

// In-memory fallback storage when Redis is unavailable
const memoryCache = global.__memoryCache || new Map<string, { value: string; expiresAt: number }>();
global.__memoryCache = memoryCache;

let isRedisConnected = false;

function createRedisClient(): Redis {
  const client = new Redis(REDIS_URL, {
    lazyConnect: isProdWithoutRedis,
    enableOfflineQueue: false, // Never buffer commands offline; fail fast to in-memory fallback
    maxRetriesPerRequest: 0, // Reject immediately on error so core CRUD is never blocked
    connectTimeout: 2000,
    retryStrategy(times) {
      if (isProdWithoutRedis || times > 3) {
        return null; // Stop retrying if Redis is not running or disabled
      }
      return Math.min(times * 100, 1000);
    },
    enableReadyCheck: true,
  });

  client.on('connect', () => {
    isRedisConnected = true;
  });

  client.on('ready', () => {
    isRedisConnected = true;
    if (process.env.NODE_ENV === 'development') {
      console.log('✅ Redis ready on', REDIS_URL);
    }
  });

  client.on('error', (err) => {
    isRedisConnected = false;
    if (process.env.DEBUG_CACHE === 'true') {
      console.warn('⚠️ Redis error (falling back to memory cache):', err.message);
    }
  });

  client.on('close', () => {
    isRedisConnected = false;
  });

  client.on('end', () => {
    isRedisConnected = false;
  });

  return client;
}

export const redis = global.__redisClient || createRedisClient();
global.__redisClient = redis;

export function isRedisAvailable(): boolean {
  if (isProdWithoutRedis) {
    return false;
  }
  return isRedisConnected && redis.status === 'ready';
}

export async function checkRedisHealth(): Promise<{ status: 'healthy' | 'degraded' | 'offline'; latencyMs: number }> {
  if (isProdWithoutRedis || !isRedisAvailable()) {
    return { status: 'offline', latencyMs: 0 };
  }
  const start = Date.now();
  try {
    await redis.ping();
    return { status: 'healthy', latencyMs: Date.now() - start };
  } catch {
    return { status: 'degraded', latencyMs: Date.now() - start };
  }
}

export { memoryCache };
