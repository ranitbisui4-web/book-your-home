import { NextResponse } from "next/server";
import { z } from "zod";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { COOKIE_NAME, createSessionToken } from "@/lib/auth/session";
import { generateId } from "@/lib/utils";

const signupSchema = z.object({
  fullName: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(10).max(15),
  isAdultConfirmed: z.literal(true, {
    errorMap: () => ({ message: "You must confirm you are 18+ to create a CampusNest account." })
  }),
  consentConfirmed: z.literal(true, {
    errorMap: () => ({ message: "Privacy consent under DPDP rules is required." })
  }),
  language: z.enum(["en", "bn"]).default("en"),
  course: z.string().max(60).default("B.Tech CSE"),
  semester: z.number().int().min(1).max(10).default(1),
  provider: z.enum(["email", "google"]).default("email"),
  requestOwnerRole: z.boolean().default(false)
});

export async function POST(req: Request) {
  const body: unknown = await req.json();
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid signup input" },
      { status: 400 }
    );
  }

  const db = getDB();
  const existing = db.users.find(
    (u) => u.email.toLowerCase() === parsed.data.email.toLowerCase()
  );

  if (existing) {
    const token = createSessionToken(existing.id);
    const res = NextResponse.json({ user: existing, isNew: false });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14
    });
    return res;
  }

  const roles: ("student" | "owner")[] = parsed.data.requestOwnerRole
    ? ["student", "owner"]
    : ["student"];

  const newUser = {
    id: generateId("usr"),
    fullName: parsed.data.fullName,
    email: parsed.data.email.toLowerCase(),
    phone: parsed.data.phone,
    language: parsed.data.language,
    isAdultConfirmed: true,
    collegeId: db.colleges[0]?.id ?? "col_ju",
    course: parsed.data.course,
    semester: parsed.data.semester,
    roles,
    emailAlerts: true,
    pushAlerts: false,
    consentGivenAt: new Date().toISOString(),
    strikeCount: 0,
    blockedUntil: null,
    banned: false,
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  appendAuditLog(db, {
    actorId: newUser.id,
    actorName: newUser.fullName,
    action: parsed.data.provider === "google" ? "USER_SIGNUP_GOOGLE" : "USER_SIGNUP_EMAIL",
    entityType: "profile",
    entityId: newUser.id,
    metadata: { roles }
  });
  saveDB(db);

  const token = createSessionToken(newUser.id);
  const res = NextResponse.json({ user: newUser, isNew: true }, { status: 201 });
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14
  });
  return res;
}
