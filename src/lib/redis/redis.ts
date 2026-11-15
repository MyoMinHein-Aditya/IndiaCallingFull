import Redis from 'ioredis';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

declare global {
  // eslint-disable-next-line no-var
  var __redisClient: Redis | undefined;
  // eslint-disable-next-line no-var
  var __memoryCache: Map<string, { value: string; expiresAt: number }> | undefined;
}

// In-memory fallback storage when Redis is unavailable
const memoryCache = global.__memoryCache || new Map<string, { value: string; expiresAt: number }>();
if (process.env.NODE_ENV !== 'production') {
  global.__memoryCache = memoryCache;
}

let isRedisConnected = false;

function createRedisClient(): Redis {
  const client = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 1,
    connectTimeout: 3000,
    retryStrategy(times) {
      if (times > 5) {
        return null;
      }
      return Math.min(times * 100, 2000);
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

  return client;
}

export const redis = global.__redisClient || createRedisClient();

if (process.env.NODE_ENV !== 'production') {
  global.__redisClient = redis;
}

export function isRedisAvailable(): boolean {
  return redis.status === 'ready' || redis.status === 'connect';
}

export async function checkRedisHealth(): Promise<{ status: 'healthy' | 'degraded' | 'offline'; latencyMs: number }> {
  const start = Date.now();
  try {
    await redis.ping();
    return { status: 'healthy', latencyMs: Date.now() - start };
  } catch (err) {
    return { status: 'degraded', latencyMs: Date.now() - start };
  }
}

export { memoryCache };
