import { RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_MS } from './constants';

type Bucket = { count: number; resetAt: number };

/**
 * Best-effort fixed-window limiter, kept in memory per server instance.
 * It stops one client from looping the AI endpoint from a single instance.
 * On serverless platforms each instance has its own memory, so this is a
 * first line of defense, not a global quota.
 */
const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkRateLimit(key: string, now: number = Date.now()): RateLimitResult {
  if (buckets.size > MAX_BUCKETS) {
    for (const [k, b] of buckets) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }
  const prev = buckets.get(key);
  if (!prev || prev.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (prev.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((prev.resetAt - now) / 1000)),
    };
  }
  prev.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimit(): void {
  buckets.clear();
}
