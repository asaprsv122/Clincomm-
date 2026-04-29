// ─────────────────────────────────────────────────────────────
// Rate Limit Middleware
// ─────────────────────────────────────────────────────────────
// Per-user (or per-IP if unauthenticated) token bucket. Defaults to
// 20 req/min — enough for a normal ClinComm session (15-30 turns over
// 10-20 min), but blocks DevTools-script abuse.
//
// Store is pluggable:
//   - InMemoryStore         — single-process, zero deps
//   - RedisRateLimitStore   — multi-instance shared store, configured by REDIS_URL
// ─────────────────────────────────────────────────────────────

import type { Request, Response, NextFunction } from 'express';

interface Bucket {
  tokens: number;      // current tokens remaining in this window
  resetAt: number;     // epoch ms when the window resets
}

export interface RateLimitStore {
  /** Returns the bucket after consuming 1 token (or throws). Atomic. */
  consume(key: string, max: number, windowMs: number, now: number): Promise<{ allowed: boolean; remaining: number; resetAt: number }>;
}

export type RateLimitStoreKind = 'memory' | 'redis' | 'custom';
export interface RateLimitStoreStatus {
  kind: RateLimitStoreKind;
  shared: boolean;
  healthy: boolean;
  configuredAt: string;
  error?: string;
}

// ─── Default: in-memory store ───
class InMemoryStore implements RateLimitStore {
  private buckets = new Map<string, Bucket>();
  private lastSweep = Date.now();

  private sweep(now: number, windowMs: number) {
    if (now - this.lastSweep < 5 * windowMs) return;
    this.lastSweep = now;
    for (const [k, b] of this.buckets) if (b.resetAt < now) this.buckets.delete(k);
  }

  async consume(key: string, max: number, windowMs: number, now: number) {
    this.sweep(now, windowMs);
    let b = this.buckets.get(key);
    if (!b || b.resetAt < now) {
      b = { tokens: max, resetAt: now + windowMs };
      this.buckets.set(key, b);
    }
    if (b.tokens <= 0) {
      return { allowed: false, remaining: 0, resetAt: b.resetAt };
    }
    b.tokens -= 1;
    return { allowed: true, remaining: b.tokens, resetAt: b.resetAt };
  }
}

let activeStore: RateLimitStore = new InMemoryStore();
let activeStoreStatus: RateLimitStoreStatus = {
  kind: 'memory',
  shared: false,
  healthy: true,
  configuredAt: new Date().toISOString(),
};

export function setRateLimitStore(store: RateLimitStore, status: Partial<RateLimitStoreStatus> = {}) {
  activeStore = store;
  activeStoreStatus = {
    kind: status.kind ?? 'custom',
    shared: status.shared ?? false,
    healthy: status.healthy ?? true,
    configuredAt: status.configuredAt ?? new Date().toISOString(),
    error: status.error,
  };
}

export function markRateLimitStoreUnhealthy(error: string) {
  activeStoreStatus = { ...activeStoreStatus, healthy: false, error };
}

export function getRateLimitStoreStatus(): RateLimitStoreStatus {
  return { ...activeStoreStatus };
}

const DEFAULT_WINDOW_MS = 60_000;

export interface RateLimitOptions {
  max?: number;
  keyGenerator?: (req: Request) => string;
  skip?: (req: Request) => boolean;
  message?: string;
  windowMs?: number;
}

function defaultKey(req: Request): string {
  const auth = (req as any).auth;
  if (auth?.sub) return `user:${auth.sub}`;
  const fwd = req.headers['x-forwarded-for'];
  const ip = Array.isArray(fwd) ? fwd[0] : (typeof fwd === 'string' ? fwd.split(',')[0].trim() : req.ip);
  return `ip:${ip || 'unknown'}`;
}

export function rateLimit(opts: RateLimitOptions = {}) {
  const max = opts.max ?? 20;
  const windowMs = opts.windowMs ?? DEFAULT_WINDOW_MS;
  const keyOf = opts.keyGenerator ?? defaultKey;
  const message = opts.message ?? 'Too many requests. Please slow down.';

  return async function rateLimitMw(req: Request, res: Response, next: NextFunction) {
    if (opts.skip?.(req)) return next();
    try {
      const now = Date.now();
      const key = keyOf(req);
      const result = await activeStore.consume(key, max, windowMs, now);

      res.setHeader('X-RateLimit-Limit', max);
      res.setHeader('X-RateLimit-Remaining', result.remaining);
      res.setHeader('X-RateLimit-Reset', Math.ceil(result.resetAt / 1000));

      if (!result.allowed) {
        const retryAfter = Math.max(1, Math.ceil((result.resetAt - now) / 1000));
        res.setHeader('Retry-After', retryAfter);
        return res.status(429).json({
          error: { code: 'rate_limit_exceeded', message, retryAfterSec: retryAfter },
        });
      }
      return next();
    } catch (err: any) {
      // Fail-open on store errors (do not lock everyone out if Redis dies),
      // but mark status so Admin readiness reports the shared store as unhealthy.
      markRateLimitStoreUnhealthy(err?.message || 'rate-limit store failed');
      return next();
    }
  };
}

// ═════════════════════════════════════════════════════════════
// Concurrency semaphore — limits simultaneous in-flight upstream calls
// to the LLM providers regardless of rate-limit state.
// ═════════════════════════════════════════════════════════════
export interface SemaphoreOptions {
  max?: number;
  queueTimeoutMs?: number;
}

export function createConcurrencyLimiter(opts: SemaphoreOptions = {}) {
  const max = opts.max ?? 10;
  const queueTimeoutMs = opts.queueTimeoutMs ?? 20_000;
  let inFlight = 0;
  const waiters: Array<{ resolve: () => void; timer: NodeJS.Timeout; reject: (e: Error) => void }> = [];

  async function acquire(): Promise<void> {
    if (inFlight < max) { inFlight++; return; }
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        const i = waiters.findIndex(w => w.resolve === resolve);
        if (i >= 0) waiters.splice(i, 1);
        reject(new Error('Concurrency queue timeout (backend is saturated — try again)'));
      }, queueTimeoutMs);
      waiters.push({ resolve: () => { inFlight++; resolve(); }, timer, reject });
    });
  }

  function release(): void {
    inFlight = Math.max(0, inFlight - 1);
    const next = waiters.shift();
    if (next) {
      clearTimeout(next.timer);
      next.resolve();
    }
  }

  async function run<T>(fn: () => Promise<T>): Promise<T> {
    await acquire();
    try { return await fn(); }
    finally { release(); }
  }

  return { acquire, release, run, get inFlight() { return inFlight; }, get queueLength() { return waiters.length; } };
}
