export function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') {
    return fallback;
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  const rounded = Math.round(num);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

export function sanitizeShortText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function isTransientOverloadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /500|502|503|504|ECONNRESET|ETIMEDOUT|UNAVAILABLE|high demand|overloaded/i.test(msg);
}

export function shouldFailoverModel(err: unknown): boolean {
  if (isTransientOverloadError(err)) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /404|NOT_FOUND|not found|unsupported model|model.*not available/i.test(msg);
}

export interface OriginCheckHeaders {
  origin?: string;
  host?: string;
  forwardedHost?: string;
}

/**
 * Verifies that browser-originated POST requests (which include an Origin header)
 * come from the same host serving the app, preventing third-party websites from
 * draining server-side Gemini quota. Requests without an Origin header (same-origin
 * non-CORS or CLI health checks) are allowed and still governed by rate limits.
 */
export function isAllowedSameOriginRequest(headers: OriginCheckHeaders): boolean {
  const rawOrigin = headers.origin?.trim();
  if (!rawOrigin) return true;

  let originHost = '';
  try {
    originHost = new URL(rawOrigin).host.toLowerCase();
  } catch {
    return false;
  }

  const allowedHosts = new Set<string>();
  const addHostHeader = (value?: string) => {
    if (!value) return;
    for (const part of value.split(',')) {
      const clean = part.trim().toLowerCase();
      if (clean) allowedHosts.add(clean);
    }
  };
  addHostHeader(headers.host);
  addHostHeader(headers.forwardedHost);

  if (allowedHosts.size === 0) return false;
  return allowedHosts.has(originHost);
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/**
 * Lightweight in-memory sliding-window rate limiter keyed by client IP/route
 * with bounded bucket cleanup so memory stays flat under load.
 */
export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxBuckets: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(maxRequests: number, windowMs: number, maxBuckets = 2000) {
    this.maxRequests = Math.max(1, maxRequests);
    this.windowMs = Math.max(1000, windowMs);
    this.maxBuckets = Math.max(50, maxBuckets);
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const cutoff = now - this.windowMs;
    const existing = this.buckets.get(key) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      this.buckets.set(key, recent);
      const oldest = recent[0] ?? now;
      const retryAfterMs = Math.max(1000, oldest + this.windowMs - now);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.ceil(retryAfterMs / 1000),
      };
    }

    recent.push(now);
    this.buckets.set(key, recent);
    this.pruneIfNeeded(cutoff);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSec: 0,
    };
  }

  private pruneIfNeeded(cutoff: number): void {
    if (this.buckets.size <= this.maxBuckets) return;
    for (const [k, timestamps] of this.buckets.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        this.buckets.delete(k);
      } else {
        this.buckets.set(k, fresh);
      }
      if (this.buckets.size <= this.maxBuckets) break;
    }
  }
}
