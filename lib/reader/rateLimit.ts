// Per-IP rate limit for /api/read-calendar. In memory, per server instance: it stops a loop or a script from
// running up the AI bill. It is not a security wall. Only a hash-free IP string is held, and only for the window.
export const RATE_MAX = 10;
export const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_TRACKED = 5000;

export type RateResult = { ok: true } | { ok: false; retryAfterSec: number };

export interface RateLimiter {
  hit(key: string, now?: number): RateResult;
  reset(): void;
}

export function createRateLimiter(max = RATE_MAX, windowMs = RATE_WINDOW_MS): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    hit(key, now = Date.now()) {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - recent[0]!)) / 1000)) };
      }
      recent.push(now);
      hits.set(key, recent);
      if (hits.size > MAX_TRACKED) {
        for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
        // Still too many: drop the oldest keys (Map keeps insertion order), never everyone's counters at once.
        for (const k of hits.keys()) { if (hits.size <= MAX_TRACKED) break; hits.delete(k); }
      }
      return { ok: true };
    },
    reset() { hits.clear(); },
  };
}

const MAX_KEY_CHARS = 64;

/**
 * The address the nearest proxy added: the LAST entry of x-forwarded-for (earlier entries can be typed by the caller),
 * else x-real-ip, else one shared bucket. Cut short so a huge header cannot fill memory.
 */
export function clientKey(headers: Headers): string {
  const parts = headers.get("x-forwarded-for")?.split(",").map((p) => p.trim()).filter(Boolean) ?? [];
  const key = parts[parts.length - 1] || headers.get("x-real-ip")?.trim() || "unknown";
  return key.slice(0, MAX_KEY_CHARS);
}
