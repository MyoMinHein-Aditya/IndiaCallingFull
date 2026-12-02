/**
 * India Calling — Enterprise Groq Rate Limiter & Token Manager
 * 
 * Strict Telemetry & Concurrency Control for Model 'openai/gpt-oss-20b'
 * - Hard Groq Tier Limit: 8,000 TPM (Tokens Per Minute)
 * - Safe Internal Cap: 6,500 TPM (Leaves 1,500 token buffer for completions)
 * - Max Global Concurrent Requests: 2
 * - Max Per-Organization Concurrent Requests: 1
 * - Distributed Redis Tracking with In-Memory MemoryCache Fallback
 * - Accurate Retry-After Header & Regex Parsing
 * - Bounded Request Queue with Timeout
 */

import { redisConnection } from '@/lib/redis/redis';

export interface RateLimitDecision {
  allowed: boolean;
  estimatedTokens: number;
  currentTpm: number;
  remainingTpm: number;
  retryAfterMs?: number;
  reason?: 'TPM_EXCEEDED' | 'CONCURRENCY_LIMIT' | 'QUEUE_TIMEOUT' | 'ACTIVE_RATE_LIMIT_COOLDOWN';
}

export interface RateLimiterTelemetry {
  currentTpm: number;
  maxTpm: number;
  activeRequests: number;
  queuedRequests: number;
  rateLimitHits: number;
  lastRateLimitTime?: string;
  cooldownRemainingMs: number;
}

class GroqRateLimiter {
  private readonly MAX_TPM = 6500; // Safe threshold under Groq's 8000 TPM
  private readonly MAX_GLOBAL_CONCURRENT = 2;
  private readonly MAX_ORG_CONCURRENT = 1;
  private readonly MAX_QUEUE_WAIT_MS = 4000;
  private readonly TPM_WINDOW_SECONDS = 60;

  // In-memory state (fallback and low-latency tracking)
  private activeGlobalRequests = 0;
  private activeOrgRequests = new Map<string, number>();
  private inMemoryTokenHistory: Array<{ timestamp: number; tokens: number }> = [];
  private rateLimitHits = 0;
  private cooldownUntilMs = 0;

  /**
   * Fast token estimation (Rule of thumb: 1 token ~= 3.5 characters for English/JSON)
   */
  public estimateTokens(payload: any): number {
    if (!payload) return 0;
    try {
      const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
      return Math.ceil(text.length / 3.5);
    } catch {
      return 100;
    }
  }

  /**
   * Parses the retry delay from Groq error responses (headers or body text)
   */
  public parseRetryDelay(errorBody?: string, headers?: Headers): number {
    // 1. Check HTTP header 'retry-after'
    if (headers) {
      const headerVal = headers.get('retry-after');
      if (headerVal) {
        const parsedSec = parseFloat(headerVal);
        if (!isNaN(parsedSec) && parsedSec > 0) {
          return Math.ceil(parsedSec * 1000) + Math.floor(Math.random() * 300) + 150;
        }
      }
    }

    // 2. Check regex in error body string (e.g. "Please try again in 5.82s" or "try again in 6s")
    if (errorBody && typeof errorBody === 'string') {
      const regexMatch = errorBody.match(/try again in ([\d\.]+)s/i) ||
                         errorBody.match(/in ([\d\.]+) seconds/i) ||
                         errorBody.match(/retry after ([\d\.]+)s/i);
      if (regexMatch && regexMatch[1]) {
        const sec = parseFloat(regexMatch[1]);
        if (!isNaN(sec) && sec > 0) {
          return Math.ceil(sec * 1000) + Math.floor(Math.random() * 300) + 200;
        }
      }
    }

    // Default conservative backoff with jitter (2.5s)
    return 2500 + Math.floor(Math.random() * 500);
  }

  /**
   * Records a 429 rate limit hit from Groq to activate temporary system cooldown
   */
  public recordRateLimitHit(delayMs: number): void {
    this.rateLimitHits++;
    this.cooldownUntilMs = Math.max(this.cooldownUntilMs, Date.now() + delayMs);
    console.warn(`[GroqRateLimiter] 429 Rate Limit event logged. Cooldown active for ${delayMs}ms (Until ${new Date(this.cooldownUntilMs).toISOString()})`);
  }

  /**
   * Calculates current rolling 60s TPM consumption
   */
  public async getCurrentTpm(): Promise<number> {
    const now = Date.now();
    const windowStart = now - this.TPM_WINDOW_SECONDS * 1000;

    // Prune expired in-memory entries
    this.inMemoryTokenHistory = this.inMemoryTokenHistory.filter((entry) => entry.timestamp > windowStart);
    const inMemTpm = this.inMemoryTokenHistory.reduce((sum, e) => sum + e.tokens, 0);

    if (!redisConnection.isAvailable()) {
      return inMemTpm;
    }

    try {
      const currentMinute = Math.floor(now / 60000);
      const prevMinute = currentMinute - 1;
      const keyCurr = `groq:tpm:${currentMinute}`;
      const keyPrev = `groq:tpm:${prevMinute}`;

      const [valCurr, valPrev] = await Promise.all([
        redisConnection.client.get(keyCurr),
        redisConnection.client.get(keyPrev),
      ]);

      const currCount = parseInt(valCurr || '0', 10);
      const prevCount = parseInt(valPrev || '0', 10);

      // Weighted sliding window calculation
      const secondsIntoMinute = Math.floor((now % 60000) / 1000);
      const prevWeight = (60 - secondsIntoMinute) / 60;
      const slidingTpm = Math.round(currCount + prevCount * prevWeight);

      return Math.max(slidingTpm, inMemTpm);
    } catch {
      return inMemTpm;
    }
  }

  /**
   * Records completed token consumption into Redis and local sliding window
   */
  public async recordTokenUsage(tokens: number): Promise<void> {
    if (tokens <= 0) return;
    const now = Date.now();

    // 1. In-memory record
    this.inMemoryTokenHistory.push({ timestamp: now, tokens });

    // 2. Redis record with 120s TTL
    if (redisConnection.isAvailable()) {
      try {
        const currentMinute = Math.floor(now / 60000);
        const key = `groq:tpm:${currentMinute}`;
        await redisConnection.client.incrby(key, tokens);
        await redisConnection.client.expire(key, 120);
      } catch (err: any) {
        // Silently fall back to in-memory
      }
    }
  }

  /**
   * Acquires permission to execute a Groq call, checking TPM budget,
   * active cooldown, and concurrency limits.
   */
  public async acquireCapacity(options: {
    estimatedTokens: number;
    organizationId?: string;
    timeoutMs?: number;
  }): Promise<RateLimitDecision> {
    const { estimatedTokens, organizationId = 'global', timeoutMs = this.MAX_QUEUE_WAIT_MS } = options;
    const startWait = Date.now();

    while (Date.now() - startWait < timeoutMs) {
      const now = Date.now();

      // Check 1: Active cooldown from previous 429
      if (now < this.cooldownUntilMs) {
        const waitNeeded = this.cooldownUntilMs - now;
        if (waitNeeded > (timeoutMs - (now - startWait))) {
          return {
            allowed: false,
            estimatedTokens,
            currentTpm: await this.getCurrentTpm(),
            remainingTpm: 0,
            retryAfterMs: waitNeeded,
            reason: 'ACTIVE_RATE_LIMIT_COOLDOWN',
          };
        }
        await new Promise((r) => setTimeout(r, Math.min(waitNeeded, 500)));
        continue;
      }

      // Check 2: Global Concurrency
      if (this.activeGlobalRequests >= this.MAX_GLOBAL_CONCURRENT) {
        await new Promise((r) => setTimeout(r, 200));
        continue;
      }

      // Check 3: Per-Organization Concurrency
      const orgActive = this.activeOrgRequests.get(organizationId) || 0;
      if (orgActive >= this.MAX_ORG_CONCURRENT) {
        await new Promise((r) => setTimeout(r, 200));
        continue;
      }

      // Check 4: TPM Window Budget
      const currentTpm = await this.getCurrentTpm();
      if (currentTpm + estimatedTokens > this.MAX_TPM) {
        const remaining = Math.max(0, this.MAX_TPM - currentTpm);
        return {
          allowed: false,
          estimatedTokens,
          currentTpm,
          remainingTpm: remaining,
          retryAfterMs: 5000,
          reason: 'TPM_EXCEEDED',
        };
      }

      // Capacity granted! Increment concurrency
      this.activeGlobalRequests++;
      this.activeOrgRequests.set(organizationId, orgActive + 1);

      return {
        allowed: true,
        estimatedTokens,
        currentTpm,
        remainingTpm: Math.max(0, this.MAX_TPM - currentTpm - estimatedTokens),
      };
    }

    // Timeout while waiting in bounded queue
    return {
      allowed: false,
      estimatedTokens,
      currentTpm: await this.getCurrentTpm(),
      remainingTpm: 0,
      retryAfterMs: 3000,
      reason: 'QUEUE_TIMEOUT',
    };
  }

  /**
   * Releases concurrency slot when request finishes (success or error)
   */
  public releaseCapacity(organizationId: string = 'global'): void {
    this.activeGlobalRequests = Math.max(0, this.activeGlobalRequests - 1);
    const orgActive = this.activeOrgRequests.get(organizationId) || 0;
    if (orgActive <= 1) {
      this.activeOrgRequests.delete(organizationId);
    } else {
      this.activeOrgRequests.set(organizationId, orgActive - 1);
    }
  }

  /**
   * Telemetry snapshot
   */
  public async getTelemetry(): Promise<RateLimiterTelemetry> {
    const currentTpm = await this.getCurrentTpm();
    const now = Date.now();
    return {
      currentTpm,
      maxTpm: this.MAX_TPM,
      activeRequests: this.activeGlobalRequests,
      queuedRequests: 0,
      rateLimitHits: this.rateLimitHits,
      cooldownRemainingMs: Math.max(0, this.cooldownUntilMs - now),
    };
  }
}

export const groqRateLimiter = new GroqRateLimiter();
