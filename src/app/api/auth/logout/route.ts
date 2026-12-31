import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  COOKIE_NAME,
  SUPABASE_ACCESS_COOKIE,
  SUPABASE_REFRESH_COOKIE
} from "@/lib/auth/session";
import { getSupabaseServerAuthClient, isSupabaseConfigured } from "@/lib/supabase/client";

export async function POST() {
  if (isSupabaseConfigured()) {
    const jar = await cookies();
    const token = jar.get(SUPABASE_ACCESS_COOKIE)?.value;
    if (token) {
      const supabase = getSupabaseServerAuthClient(token);
      await supabase?.auth.signOut();
    }
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_NAME);
  res.cookies.delete(SUPABASE_ACCESS_COOKIE);
  res.cookies.delete(SUPABASE_REFRESH_COOKIE);
  return res;
}
