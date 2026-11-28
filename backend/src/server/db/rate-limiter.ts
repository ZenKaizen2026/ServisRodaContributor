import type { RateLimitPolicy, RateLimitResult, RateLimiterPort } from '@/contracts';

interface RateLimitBucket {
  count: number;
  resetAtEpochMs: number;
}

export const AUTH_LOGIN_RATE_LIMIT_POLICY: RateLimitPolicy = {
  namespace: 'auth_login',
  limit: 10,
  window_seconds: 60,
};

export class InMemoryRateLimiter implements RateLimiterPort {
  private readonly buckets = new Map<string, RateLimitBucket>();
  private readonly nowFn: () => number;
  private checkCounter = 0;

  public constructor(nowFn: () => number = () => Date.now()) {
    this.nowFn = nowFn;
  }

  public async check(
    clientKey: string,
    policy: RateLimitPolicy
  ): Promise<RateLimitResult> {
    const now = this.nowFn();
    this.checkCounter += 1;
    if (this.checkCounter % 200 === 0) {
      this.pruneExpired(now);
    }

    const bucketKey = `${policy.namespace}:${clientKey || 'unknown'}`;
    const windowMs = Math.max(1, policy.window_seconds) * 1000;
    const existing = this.buckets.get(bucketKey);

    if (!existing || now >= existing.resetAtEpochMs) {
      const resetAtEpochMs = now + windowMs;
      const allowed = policy.limit > 0;
      if (allowed) {
        this.buckets.set(bucketKey, { count: 1, resetAtEpochMs });
      }
      return {
        allowed,
        remaining: allowed ? Math.max(0, policy.limit - 1) : 0,
        reset_at_epoch_ms: resetAtEpochMs,
      };
    }

    if (existing.count >= policy.limit) {
      return {
        allowed: false,
        remaining: 0,
        reset_at_epoch_ms: existing.resetAtEpochMs,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, policy.limit - existing.count),
      reset_at_epoch_ms: existing.resetAtEpochMs,
    };
  }

  private pruneExpired(now: number): void {
    for (const [key, bucket] of this.buckets.entries()) {
      if (now >= bucket.resetAtEpochMs) {
        this.buckets.delete(key);
      }
    }
  }
}

export function extractClientIp(headers: Headers): string {
  const forwardedFor = headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp;
  }

  return '127.0.0.1';
}
