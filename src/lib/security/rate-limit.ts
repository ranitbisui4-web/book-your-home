// Distributed rate limiter for CampusNest API routes.
// Uses Upstash Redis REST API when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
// are configured (recommended for Vercel serverless multi-instance deployments).
// Falls back to an in-memory sliding window for local dev/testing.

import { NextResponse } from "next/server";

const buckets = new Map<string, number[]>();
let warnedNoRedis = false;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
  backend: "upstash_redis" | "memory";
}

export function isDistributedRateLimitConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

/**
 * Synchronous in-memory sliding-window limiter (used by unit tests and local fallback).
 */
export function checkRateLimit(
  key: string,
  maxRequests: number = 20,
  windowMs: number = 60_000,
  nowMs: number = Date.now()
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const recent = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    buckets.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSec, backend: "memory" };
  }

  recent.push(nowMs);
  buckets.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSec: 0,
    backend: "memory"
  };
}

/**
 * Distributed rate limiter backed by Upstash Redis REST pipeline (atomic INCR + PEXPIRE + PTTL).
 * Zero external npm dependency required; works in Node.js and Edge runtimes.
 */
export async function checkRateLimitAsync(
  key: string,
  maxRequests: number = 20,
  windowMs: number = 60_000
): Promise<RateLimitResult> {
  const restUrl = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/$/, "");
  const restToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!restUrl || !restToken) {
    if (process.env.NODE_ENV === "production" && !warnedNoRedis) {
      warnedNoRedis = true;
      console.warn(
        "[CampusNest] Upstash Redis not configured (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN). Falling back to per-instance in-memory rate limiting."
      );
    }
    return checkRateLimit(key, maxRequests, windowMs);
  }

  const redisKey = `cn:rl:${key}`;
  try {
    const res = await fetch(`${restUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${restToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PEXPIRE", redisKey, windowMs, "NX"],
        ["PTTL", redisKey]
      ]),
      cache: "no-store"
    });

    if (!res.ok) {
      throw new Error(`Upstash pipeline HTTP ${res.status}`);
    }

    const data = (await res.json()) as Array<{ result?: number; error?: string }>;
    const count = Number(data[0]?.result ?? 0);
    const pttlMs = Math.max(0, Number(data[2]?.result ?? windowMs));

    if (count > maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil(pttlMs / 1000)),
        backend: "upstash_redis"
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - count),
      retryAfterSec: 0,
      backend: "upstash_redis"
    };
  } catch (err) {
    console.error("[CampusNest] Upstash rate limit error:", err instanceof Error ? err.message : err);
    if (process.env.RATE_LIMIT_FAIL_CLOSED === "true") {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.ceil(windowMs / 1000),
        backend: "upstash_redis"
      };
    }
    return checkRateLimit(key, maxRequests, windowMs);
  }
}

export function rateLimitResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    { error: `Too many requests. Try again in ${result.retryAfterSec}s.` },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSec),
        "X-RateLimit-Remaining": String(result.remaining),
        "X-RateLimit-Backend": result.backend
      }
    }
  );
}

export function getRequestClientKey(req: Request, scope: string): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";
  return `${scope}:${ip}`;
}

export function resetRateLimitsForTest(): void {
  buckets.clear();
}
