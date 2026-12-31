import { NextResponse } from "next/server";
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

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin;

  if (!code || !isSupabaseConfigured()) {
    return NextResponse.redirect(`${appUrl}/account?authError=missing_code`);
  }

  const supabase = getSupabaseServerAuthClient();
  if (!supabase) {
    return NextResponse.redirect(`${appUrl}/account?authError=supabase_unavailable`);
  }

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session || !data.user) {
    return NextResponse.redirect(`${appUrl}/account?authError=exchange_failed`);
  }

  // Never silently confirm 18+ or DPDP consent on first OAuth sign-in.
  // Redirect new users without a profile to complete explicit onboarding consent.
  let needsOnboarding = false;
  const adminClient = getSupabaseAdminClient();
  if (adminClient) {
    const { data: existingProfile } = await adminClient
      .from("profiles")
      .select("id")
      .eq("id", data.user.id)
      .maybeSingle();
    if (!existingProfile) {
      needsOnboarding = true;
    }
  }

  const destination = needsOnboarding
    ? `${appUrl}/account?completeOnboarding=1`
    : `${appUrl}/account`;
  const res = NextResponse.redirect(destination);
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
