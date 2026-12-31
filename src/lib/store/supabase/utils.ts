import crypto from "crypto";
import { cookies, headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getSupabaseAdminClient,
  getSupabaseServerAuthClient,
  isSupabaseAdminConfigured,
  isSupabaseConfigured
} from "@/lib/supabase/client";
import { SUPABASE_ACCESS_COOKIE } from "@/lib/auth/session";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

/**
 * Deterministic UUID derived from legacy string IDs (e.g., "stay_1", "bk_1").
 * Must stay identical to `scripts/migrate-json-to-supabase.ts` so re-runs are idempotent.
 */
export function toDeterministicUuid(legacyId: string): string {
  const hash = crypto.createHash("sha256").update(`campusnest:${legacyId}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export function isSupabaseStorageActive(): boolean {
  return isSupabaseConfigured() && isSupabaseAdminConfigured();
}

export async function getAccessTokenFromRequest(): Promise<string | undefined> {
  try {
    const hdrs = await headers();
    const authHeader = hdrs.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token) return token;
    }
    const jar = await cookies();
    return jar.get(SUPABASE_ACCESS_COOKIE)?.value;
  } catch {
    return undefined;
  }
}

/**
 * Returns an RLS-scoped Supabase client acting as the signed-in user (or anon when unauthenticated).
 * Preferred for all user-facing reads & writes.
 */
export async function getUserScopedSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured()) return null;
  const token = await getAccessTokenFromRequest();
  return getSupabaseServerAuthClient(token);
}

/**
 * Server-only privileged client for atomic RPCs, audit logging, and cross-table system jobs.
 */
export function getServerAdminSupabase(): SupabaseClient | null {
  if (typeof window !== "undefined") {
    throw new Error("Admin Supabase client cannot be used in browser code.");
  }
  return getSupabaseAdminClient();
}

/**
 * Resolves either a UUID primary key or a legacy string ID (e.g. "stay_1") to the table's UUID.
 */
export async function resolveEntityUuid(
  client: SupabaseClient,
  table: string,
  idOrLegacy: string
): Promise<string | null> {
  if (isUuid(idOrLegacy)) return idOrLegacy;
  const { data } = await client
    .from(table)
    .select("id")
    .eq("legacy_id", idOrLegacy)
    .maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

export function mapPostgresErrorToHttp(error: { code?: string; message?: string }): {
  status: number;
  message: string;
} {
  switch (error.code) {
    case "P0002":
      return { status: 404, message: error.message ?? "Record not found." };
    case "42501":
      return { status: 403, message: error.message ?? "Forbidden." };
    case "23505":
      return { status: 409, message: error.message ?? "Conflict: duplicate or already reserved." };
    case "22023":
    case "23514":
    case "22P02":
      return { status: 400, message: error.message ?? "Invalid input." };
    default:
      return { status: 500, message: error.message ?? "Database error." };
  }
}
