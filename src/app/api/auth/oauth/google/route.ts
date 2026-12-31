import { NextResponse } from "next/server";
import { getSupabaseServerAuthClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  checkRateLimitAsync,
  getRequestClientKey,
  rateLimitResponse
} from "@/lib/security/rate-limit";

export async function POST(req: Request) {
  const rl = await checkRateLimitAsync(getRequestClientKey(req, "auth_oauth"), 10, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl);

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Google OAuth requires Supabase Auth (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY)."
      },
      { status: 503 }
    );
  }

  const supabase = getSupabaseServerAuthClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase Auth unavailable." }, { status: 503 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${appUrl.replace(/\/$/, "")}/api/auth/callback`
    }
  });

  if (error || !data.url) {
    return NextResponse.json(
      { error: error?.message ?? "Could not start Google OAuth flow." },
      { status: 500 }
    );
  }

  return NextResponse.json({ url: data.url });
}
