import { NextResponse } from "next/server";
import { z } from "zod";
import { getDB } from "@/lib/store/db";
import { COOKIE_NAME, createSessionToken, getCurrentUser } from "@/lib/auth/session";

const switchSchema = z.object({
  userId: z.string().min(1)
});

export async function GET() {
  const db = getDB();
  let user = await getCurrentUser();
  // Provide demo user metadata so UI can show quick role switching for evaluation
  const demoUsers = db.users.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    roles: u.roles
  }));

  if (!user) {
    // Auto-select Arjun (student) in response preview if no cookie yet without silently bypassing strict API auth checks
    return NextResponse.json({ user: null, demoUsers });
  }

  return NextResponse.json({
    user: {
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
    },
    demoUsers
  });
}

export async function POST(req: Request) {
  const body: unknown = await req.json();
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
  const res = NextResponse.json({ user: target });
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14
  });
  return res;
}
