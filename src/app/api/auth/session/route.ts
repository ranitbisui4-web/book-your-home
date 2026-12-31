import { NextResponse } from "next/server";
import { z } from "zod";
import { getDB } from "@/lib/store/db";
import {
  COOKIE_NAME,
  createSessionToken,
  getCurrentUser,
  getSessionCookieOptions,
  isDemoAuthEnabled
} from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import {
  checkRateLimitAsync,
  getRequestClientKey,
  rateLimitResponse
} from "@/lib/security/rate-limit";

const switchSchema = z.object({
  userId: z.string().min(1).max(100)
});

export async function GET() {
  const user = await getCurrentUser();
  const demoAuthEnabled = isDemoAuthEnabled();
  const supabaseAuthEnabled = isSupabaseConfigured();

  // Never expose user lists / demo switch targets unless explicitly enabled in local dev
  const demoUsers = demoAuthEnabled
    ? getDB().users.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        roles: u.roles
      }))
    : [];

  return NextResponse.json({
    user: user
      ? {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          language: user.language,
          course: user.course,
          semester: user.semester,
          roles: user.roles,
          emailAlerts: user.emailAlerts,
          pushAlerts: user.pushAlerts,
          strikeCount: user.strikeCount,
          blockedUntil: user.blockedUntil,
          banned: user.banned
        }
      : null,
    demoUsers,
    demoAuthEnabled,
    supabaseAuthEnabled
  });
}

export async function POST(req: Request) {
  // Strictly disabled in production and whenever ENABLE_DEMO_AUTH !== "true"
  if (!isDemoAuthEnabled()) {
    return NextResponse.json(
      {
        error:
          "Demo user switching is disabled in production. Please sign in with Supabase Auth."
      },
      { status: 403 }
    );
  }

  const rl = await checkRateLimitAsync(getRequestClientKey(req, "auth_demo_switch"), 15, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = switchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid user selection" }, { status: 400 });
  }

  const db = getDB();
  const target = db.users.find((u) => u.id === parsed.data.userId);
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const token = createSessionToken(target.id);
  const res = NextResponse.json({
    user: {
      id: target.id,
      fullName: target.fullName,
      email: target.email,
      roles: target.roles
    }
  });
  res.cookies.set(COOKIE_NAME, token, getSessionCookieOptions());
  return res;
}
