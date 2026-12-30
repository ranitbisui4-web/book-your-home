// Sliding-window in-memory rate limiter for CampusNest mutation routes.
// Note: Use Upstash Redis / Vercel Firewall for distributed multi-region enforcement in production.

const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number = 20,
  windowMs: number = 60_000,
  nowMs: number = Date.now()
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const cutoff = nowMs - windowMs;
  const recent = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    buckets.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  recent.push(nowMs);
  buckets.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSec: 0
  };
}

export function getRequestClientKey(req: Request, scope: string): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  return `${scope}:${ip}`;
}

export function resetRateLimitsForTest(): void {
  buckets.clear();
}
