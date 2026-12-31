import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { getDB } from "@/lib/store/db";
import {
  getSupabaseAdminClient,
  getSupabaseServerAuthClient,
  isSupabaseConfigured
} from "@/lib/supabase/client";
import type { AppRole, UserProfile } from "@/lib/store/types";

const COOKIE_NAME = "campusnest_session";
const SUPABASE_ACCESS_COOKIE = "sb-access-token";
const SUPABASE_REFRESH_COOKIE = "sb-refresh-token";
const SESSION_MAX_AGE = 60 * 60 * 24 * 14; // 14 days
const MIN_SECRET_LENGTH = 32;

const globalForSecret = globalThis as unknown as {
  __campusNestDevSecret?: string;
};

/**
 * Returns the HMAC signing secret for legacy/dev cookies.
 * - Production strictly requires SESSION_SECRET (>= 32 chars) and fails closed if missing.
 * - Non-production generates an ephemeral CSPRNG secret per process (no hardcoded secret).
 */
export function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length >= MIN_SECRET_LENGTH) {
    return envSecret;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SECURITY ERROR: SESSION_SECRET environment variable must be set to at least 32 characters in production."
    );
  }

  if (envSecret && envSecret.length > 0 && envSecret.length < MIN_SECRET_LENGTH) {
    console.warn(
      `[CampusNest] SESSION_SECRET is shorter than ${MIN_SECRET_LENGTH} chars. Generating an ephemeral CSPRNG secret for local development.`
    );
  }

  if (!globalForSecret.__campusNestDevSecret) {
    globalForSecret.__campusNestDevSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForSecret.__campusNestDevSecret;
}

/**
 * Demo role switching is strictly forbidden in production builds.
 * To enable locally during development only, set ENABLE_DEMO_AUTH=true with NODE_ENV!=production.
 */
export function isDemoAuthEnabled(): boolean {
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  return process.env.ENABLE_DEMO_AUTH === "true";
}

export function getSessionCookieOptions(maxAge: number = SESSION_MAX_AGE) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge
  };
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

export function createSessionToken(userId: string): string {
  const encoded = Buffer.from(JSON.stringify({ uid: userId, iat: Date.now() })).toString("base64url");
  const sig = sign(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  let expected: string;
  try {
    expected = sign(encoded);
  } catch {
    // Missing SESSION_SECRET in production -> fail closed
    return null;
  }

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      uid?: string;
    };
    return parsed.uid ?? null;
  } catch {
    return null;
  }
}

async function resolveSupabaseUser(): Promise<UserProfile | null> {
  if (!isSupabaseConfigured()) return null;

  const jar = await cookies();
  const hdrs = await headers();
  const authHeader = hdrs.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const token = bearerToken || jar.get(SUPABASE_ACCESS_COOKIE)?.value;
  if (!token) return null;

  const authClient = getSupabaseServerAuthClient(token);
  if (!authClient) return null;

  const { data: userData, error: userErr } = await authClient.auth.getUser(token);
  if (userErr || !userData.user) return null;

  const authUser = userData.user;
  const dbClient = getSupabaseAdminClient() ?? authClient;

  const [{ data: profile }, { data: rolesRows }] = await Promise.all([
    dbClient.from("profiles").select("*").eq("id", authUser.id).maybeSingle(),
    dbClient.from("user_roles").select("role").eq("user_id", authUser.id)
  ]);

  if (!profile) {
    return {
      id: authUser.id,
      fullName: (authUser.user_metadata?.full_name as string) || authUser.email?.split("@")[0] || "User",
      email: authUser.email ?? "",
      phone: (authUser.user_metadata?.phone as string) || "",
      language: "en",
      isAdultConfirmed: Boolean(authUser.user_metadata?.is_adult_confirmed),
      collegeId: "",
      course: (authUser.user_metadata?.course as string) || "",
      semester: Number(authUser.user_metadata?.semester) || 1,
      roles: ["student"],
      emailAlerts: true,
      pushAlerts: false,
      consentGivenAt: authUser.created_at,
      strikeCount: 0,
      blockedUntil: null,
      banned: false,
      createdAt: authUser.created_at
    };
  }

  const roles: AppRole[] =
    rolesRows && rolesRows.length > 0
      ? (rolesRows.map((r) => r.role as AppRole))
      : ["student"];

  return {
    id: profile.id as string,
    fullName: profile.full_name as string,
    email: profile.email as string,
    phone: (profile.phone as string) ?? "",
    language: (profile.language as "en" | "bn") ?? "en",
    isAdultConfirmed: Boolean(profile.is_adult_confirmed),
    collegeId: (profile.college_id as string) ?? "",
    course: (profile.course as string) ?? "",
    semester: Number(profile.semester) || 1,
    roles,
    emailAlerts: Boolean(profile.email_alerts),
    pushAlerts: Boolean(profile.push_alerts),
    consentGivenAt: profile.consent_given_at as string,
    strikeCount: Number(profile.strike_count) || 0,
    blockedUntil: (profile.blocked_until as string | null) ?? null,
    banned: Boolean(profile.banned),
    createdAt: profile.created_at as string
  };
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  // 1. Prefer verified Supabase Auth session whenever Supabase is configured
  if (isSupabaseConfigured()) {
    return resolveSupabaseUser();
  }

  // 2. Fallback signed session cookie (only valid with strong SESSION_SECRET in production)
  const jar = await cookies();
  const raw = jar.get(COOKIE_NAME)?.value;
  if (!raw) return null;

  const uid = verifySessionToken(raw);
  if (!uid) return null;

  const db = getDB();
  return db.users.find((u) => u.id === uid) ?? null;
}

export function hasRole(user: UserProfile | null, role: AppRole): boolean {
  if (!user) return false;
  return user.roles.includes(role);
}

export function isUserBlocked(user: UserProfile): boolean {
  if (user.banned) return true;
  if (user.blockedUntil && new Date(user.blockedUntil).getTime() > Date.now()) {
    return true;
  }
  return false;
}

export function requireRoleResponse(
  user: UserProfile | null,
  allowedRoles: AppRole[],
  options?: { allowBlocked?: boolean }
): NextResponse | null {
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!options?.allowBlocked && isUserBlocked(user)) {
    return NextResponse.json({ error: "Your account is currently suspended." }, { status: 403 });
  }
  if (!allowedRoles.some((r) => user.roles.includes(r))) {
    return NextResponse.json(
      { error: `Forbidden. Requires role: ${allowedRoles.join(" or ")}.` },
      { status: 403 }
    );
  }
  return null;
}

export {
  COOKIE_NAME,
  SUPABASE_ACCESS_COOKIE,
  SUPABASE_REFRESH_COOKIE,
  SESSION_MAX_AGE
};
