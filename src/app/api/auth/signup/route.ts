import { NextResponse } from "next/server";
import { z } from "zod";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import {
  COOKIE_NAME,
  SUPABASE_ACCESS_COOKIE,
  SUPABASE_REFRESH_COOKIE,
  createSessionToken,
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
import { generateId } from "@/lib/utils";

const signupSchema = z.object({
  fullName: z.string().min(2).max(80),
  email: z.string().email().max(120),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128).optional(),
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
  const rl = await checkRateLimitAsync(getRequestClientKey(req, "auth_signup"), 10, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid signup input" },
      { status: 400 }
    );
  }

  if (parsed.data.provider === "email" && !parsed.data.password) {
    return NextResponse.json(
      { error: "Password (minimum 8 characters) is required for email signup." },
      { status: 400 }
    );
  }

  // Only allow self-assignment of student (and optional owner). Privileged roles are admin-only.
  const roles: ("student" | "owner")[] = parsed.data.requestOwnerRole
    ? ["student", "owner"]
    : ["student"];

  // 1. Production / Supabase Auth path
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerAuthClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase client unavailable." }, { status: 503 });
    }

    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.password!,
      options: {
        data: {
          full_name: parsed.data.fullName,
          phone: parsed.data.phone,
          is_adult_confirmed: true,
          consent_given_at: new Date().toISOString(),
          language: parsed.data.language,
          course: parsed.data.course,
          semester: parsed.data.semester
        }
      }
    });

    if (error || !data.user) {
      const status = error?.message?.toLowerCase().includes("already") ? 409 : 400;
      return NextResponse.json(
        { error: error?.message ?? "Could not create account." },
        { status }
      );
    }

    const adminClient = getSupabaseAdminClient();
    if (adminClient) {
      const { data: firstCollege } = await adminClient
        .from("colleges")
        .select("id")
        .limit(1)
        .maybeSingle();

      await adminClient.from("profiles").upsert({
        id: data.user.id,
        full_name: parsed.data.fullName,
        email: parsed.data.email.toLowerCase(),
        phone: parsed.data.phone,
        language: parsed.data.language,
        is_adult_confirmed: true,
        college_id: firstCollege?.id ?? null,
        course: parsed.data.course,
        semester: parsed.data.semester,
        consent_given_at: new Date().toISOString()
      });

      await adminClient.from("user_roles").upsert(
        roles.map((role) => ({ user_id: data.user!.id, role })),
        { onConflict: "user_id,role" }
      );

      await adminClient.from("audit_logs").insert({
        actor_id: data.user.id,
        action: "USER_SIGNUP_EMAIL",
        entity_type: "profile",
        entity_id: data.user.id,
        metadata: { roles }
      });
    }

    const res = NextResponse.json(
      {
        user: {
          id: data.user.id,
          fullName: parsed.data.fullName,
          email: parsed.data.email.toLowerCase(),
          roles
        },
        requiresEmailConfirmation: !data.session,
        isNew: true
      },
      { status: 201 }
    );

    if (data.session) {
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
    }
    return res;
  }

  // 2. Local development fallback when Supabase is not configured yet
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        error:
          "Supabase Auth is required in production. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
      },
      { status: 503 }
    );
  }

  const db = getDB();
  const existing = db.users.find(
    (u) => u.email.toLowerCase() === parsed.data.email.toLowerCase()
  );

  // Security fix: NEVER silently issue a session cookie for an existing email!
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists. Please sign in instead." },
      { status: 409 }
    );
  }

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
  res.cookies.set(COOKIE_NAME, token, getSessionCookieOptions());
  return res;
}
