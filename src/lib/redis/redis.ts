import Redis from 'ioredis';

declare global {
  // eslint-disable-next-line no-var
  var __redisClient: Redis | undefined;
  // eslint-disable-next-line no-var
  var __memoryCache: Map<string, MemoryCacheEntry> | undefined;
}

export interface MemoryCacheEntry {
  value: string;
  expiresAt: number;
}

export interface RedisHealth {
  status: 'healthy' | 'degraded' | 'offline';
  latencyMs: number;
}

/**
 * Owns the Redis client and the in-memory fallback store used when Redis is unavailable.
 * The client and the fallback map are kept on `globalThis` so development hot reloads and
 * reused serverless containers share one connection instead of opening a new one each time.
 */
export class RedisConnection {
  /** The ioredis client. Commands fail fast when Redis is down; callers fall back to `memoryCache`. */
  readonly client: Redis;
  readonly memoryCache: Map<string, MemoryCacheEntry>;

  private readonly url = process.env.REDIS_URL || 'redis://localhost:6379';
  /** True in production when no real Redis is configured: skip Redis entirely. */
  private readonly disabled: boolean;

  constructor() {
    const isLocal = this.url.includes('localhost') || this.url.includes('127.0.0.1');
    this.disabled = process.env.NODE_ENV === 'production' && (!process.env.REDIS_URL || isLocal);

    this.memoryCache = global.__memoryCache || new Map<string, MemoryCacheEntry>();
    global.__memoryCache = this.memoryCache;

    this.client = global.__redisClient || this.createClient();
    global.__redisClient = this.client;
  }

  isAvailable(): boolean {
    return !this.disabled && this.client.status === 'ready';
  }

  async checkHealth(): Promise<RedisHealth> {
    if (!this.isAvailable()) {
      return { status: 'offline', latencyMs: 0 };
    }
    const start = Date.now();
    try {
      await this.client.ping();
      return { status: 'healthy', latencyMs: Date.now() - start };
    } catch {
      return { status: 'degraded', latencyMs: Date.now() - start };
    }
  }

  private createClient(): Redis {
    const disabled = this.disabled;
    const client = new Redis(this.url, {
      lazyConnect: disabled,
      enableOfflineQueue: false, // never buffer commands offline; fail fast to the memory fallback
      maxRetriesPerRequest: 0, // reject immediately so core CRUD is never blocked
      connectTimeout: 2000,
      retryStrategy: (times) => (disabled || times > 3 ? null : Math.min(times * 100, 1000)),
      enableReadyCheck: true,
    });

    client.on('ready', () => {
      if (process.env.NODE_ENV === 'development') {
        console.log('Redis ready on', this.url);
      }
    });
    client.on('error', (err) => {
      if (process.env.DEBUG_CACHE === 'true') {
        console.warn('Redis error (falling back to memory cache):', err.message);
      }
    });

    return client;
  }
}

export const redisConnection = new RedisConnection();
