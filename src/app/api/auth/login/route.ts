import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SUPABASE_ACCESS_COOKIE,
  SUPABASE_REFRESH_COOKIE,
  getSessionCookieOptions
} from "@/lib/auth/session";
import {
  getSupabaseAdminClient,
  getSupabaseServerAuthClient,
  isSupabaseConfigured
} from "@/lib/supabase/client";
import {
  checkRateLimitAsync,
  getRequestClientKey,
  rateLimitResponse
} from "@/lib/security/rate-limit";

const loginSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(1, "Password is required.").max(128)
});

export async function POST(req: Request) {
  const rl = await checkRateLimitAsync(getRequestClientKey(req, "auth_login"), 10, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl);

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid login credentials." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServerAuthClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase Auth unavailable." }, { status: 503 });
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password
  });

  if (error || !data.session || !data.user) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  const adminClient = getSupabaseAdminClient();
  let roles: string[] = ["student"];
  let banned = false;

  if (adminClient) {
    const [{ data: profile }, { data: roleRows }] = await Promise.all([
      adminClient
        .from("profiles")
        .select("banned, blocked_until")
        .eq("id", data.user.id)
        .maybeSingle(),
      adminClient.from("user_roles").select("role").eq("user_id", data.user.id)
    ]);

    if (profile?.banned) banned = true;
    if (roleRows && roleRows.length > 0) {
      roles = roleRows.map((r) => String(r.role));
    }
  }

  if (banned) {
    return NextResponse.json(
      { error: "This account has been banned for policy violations." },
      { status: 403 }
    );
  }

  const res = NextResponse.json({
    user: {
      id: data.user.id,
      email: data.user.email,
      roles
    }
  });
  res.cookies.set(
    SUPABASE_ACCESS_COOKIE,
    data.session.access_token,
    getSessionCookieOptions(data.session.expires_in)
  );
  if (data.session.refresh_token) {
    res.cookies.set(
      SUPABASE_REFRESH_COOKIE,
      data.session.refresh_token,
      getSessionCookieOptions()
    );
  }
  return res;
}
