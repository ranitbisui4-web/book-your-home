import crypto from "crypto";
import { cookies } from "next/headers";
import { getDB } from "@/lib/store/db";
import type { AppRole, UserProfile } from "@/lib/store/types";

const COOKIE_NAME = "campusnest_session";
const SECRET = process.env.SESSION_SECRET || "campusnest-dev-session-secret-2026-change-in-prod";

function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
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
  const expected = sign(encoded);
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

export async function getCurrentUser(): Promise<UserProfile | null> {
  const db = getDB();
  const jar = await cookies();
  const raw = jar.get(COOKIE_NAME)?.value;
  if (raw) {
    const uid = verifySessionToken(raw);
    if (uid) {
      const found = db.users.find((u) => u.id === uid);
      if (found) return found;
    }
  }
  // Default signed-in demo student on first visit so UX works smoothly,
  // while switching users/roles works strictly through signed cookies.
  return null;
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

export { COOKIE_NAME };
