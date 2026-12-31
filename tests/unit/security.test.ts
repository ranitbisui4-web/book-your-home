import { describe, it, expect, afterEach } from "vitest";
import {
  getSessionSecret,
  isDemoAuthEnabled,
  createSessionToken,
  verifySessionToken,
  requireRoleResponse
} from "@/lib/auth/session";
import {
  checkRateLimitAsync,
  resetRateLimitsForTest
} from "@/lib/security/rate-limit";
import type { UserProfile } from "@/lib/store/types";

const origEnv = { ...process.env };

function restoreEnv() {
  for (const key of Object.keys(process.env)) {
    if (!(key in origEnv)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, origEnv);
}

function makeUser(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "usr_test",
    fullName: "Test User",
    email: "test@campusnest.in",
    phone: "9830000000",
    language: "en",
    isAdultConfirmed: true,
    collegeId: "col_ju",
    course: "B.Tech",
    semester: 2,
    roles: ["student"],
    emailAlerts: true,
    pushAlerts: false,
    consentGivenAt: new Date().toISOString(),
    strikeCount: 0,
    blockedUntil: null,
    banned: false,
    createdAt: new Date().toISOString(),
    ...overrides
  };
}

describe("Phase 2 Authentication & Rate-Limit Security", () => {
  afterEach(() => {
    restoreEnv();
    resetRateLimitsForTest();
  });

  it("disables demo auth strictly in production even if ENABLE_DEMO_AUTH=true", () => {
    (process.env as Record<string, string>).NODE_ENV = "production";
    process.env.ENABLE_DEMO_AUTH = "true";
    expect(isDemoAuthEnabled()).toBe(false);
  });

  it("requires a strong SESSION_SECRET (>=32 chars) in production", () => {
    (process.env as Record<string, string>).NODE_ENV = "production";
    delete process.env.SESSION_SECRET;
    expect(() => getSessionSecret()).toThrow(/SESSION_SECRET/);

    process.env.SESSION_SECRET = "too-short";
    expect(() => getSessionSecret()).toThrow(/SESSION_SECRET/);

    process.env.SESSION_SECRET = "a".repeat(32);
    expect(getSessionSecret()).toBe("a".repeat(32));
  });

  it("signs, verifies, and rejects tampered session tokens", () => {
    process.env.SESSION_SECRET = "b".repeat(48);
    const token = createSessionToken("usr_student_1");
    expect(verifySessionToken(token)).toBe("usr_student_1");

    const [payload, sig] = token.split(".");
    const tampered = `${payload}.${sig?.slice(0, -2)}xx`;
    expect(verifySessionToken(tampered)).toBeNull();
    expect(verifySessionToken("invalid")).toBeNull();
  });

  it("fails closed on verifySessionToken when SESSION_SECRET is unset in production", () => {
    process.env.SESSION_SECRET = "c".repeat(48);
    const token = createSessionToken("usr_admin_1");

    (process.env as Record<string, string>).NODE_ENV = "production";
    delete process.env.SESSION_SECRET;
    expect(verifySessionToken(token)).toBeNull();
  });

  it("enforces RBAC and suspension checks via requireRoleResponse", () => {
    expect(requireRoleResponse(null, ["admin"])?.status).toBe(401);
    expect(requireRoleResponse(makeUser({ roles: ["student"] }), ["admin"])?.status).toBe(403);
    expect(requireRoleResponse(makeUser({ roles: ["owner"], banned: true }), ["owner"])?.status).toBe(403);
    expect(
      requireRoleResponse(
        makeUser({
          roles: ["owner"],
          blockedUntil: new Date(Date.now() + 86_400_000).toISOString()
        }),
        ["owner"]
      )?.status
    ).toBe(403);
    expect(requireRoleResponse(makeUser({ roles: ["admin"] }), ["admin"])).toBeNull();
    expect(requireRoleResponse(makeUser({ roles: ["student", "owner"] }), ["owner", "admin"])).toBeNull();
  });

  it("enforces rate limits asynchronously and returns retryAfterSec", async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    const key = "sec_test:127.0.0.1";
    const r1 = await checkRateLimitAsync(key, 2, 60_000);
    const r2 = await checkRateLimitAsync(key, 2, 60_000);
    const r3 = await checkRateLimitAsync(key, 2, 60_000);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSec).toBeGreaterThan(0);
    expect(r3.backend).toBe("memory");
  });
});
