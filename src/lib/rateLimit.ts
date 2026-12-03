export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSec: number };

export type RateLimiter = { check(key: string): RateLimitResult; size(): number };

/**
 * Sliding-window limiter held in memory. On serverless this is per instance and best effort:
 * it blunts one abusive client, it is not a distributed guarantee (see DEPLOY.md).
 * The key map is hard-capped at `maxKeys`; at the cap the least recently used key is evicted,
 * and a full prune of expired keys runs at most once per second.
 */
export function createRateLimiter(opts: { limit: number; windowMs: number; now?: () => number; maxKeys?: number }): RateLimiter {
  const { limit, windowMs, now = Date.now, maxKeys = 5000 } = opts;
  const hits = new Map<string, number[]>();
  let lastPrune = Number.NEGATIVE_INFINITY;

  function prune(t: number) {
    lastPrune = t;
    for (const [key, times] of hits) {
      const last = times[times.length - 1];
      if (last === undefined || t - last >= windowMs) hits.delete(key);
    }
  }

  return {
    check(key) {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((h) => t - h < windowMs);
      hits.delete(key); // re-inserted below, which keeps Map order = least recently used first
      if (hits.size >= maxKeys) {
        if (t - lastPrune >= 1000) prune(t);
        while (hits.size >= maxKeys) {
          const oldest = hits.keys().next().value;
          if (oldest === undefined) break;
          hits.delete(oldest);
        }
      }
      if (recent.length >= limit) {
        hits.set(key, recent);
        const first = recent[0] ?? t;
        return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((first + windowMs - t) / 1000)) };
      }
      recent.push(t);
      hits.set(key, recent);
      return { allowed: true };
    },
    size() {
      return hits.size;
    },
  };
}
