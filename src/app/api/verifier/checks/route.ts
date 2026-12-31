import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  completeSafetyCheckAtomicSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { safetyCheckSchema } from "@/modules/stays";
import { generateId } from "@/lib/utils";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!hasRole(user, "verifier") && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Field verifier or admin role required." }, { status: 403 });
  }

  const body: unknown = await req.json();
  const parsed = safetyCheckSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid safety check payload" }, { status: 400 });
  }

  if (isSupabaseStorageActive()) {
    const result = await completeSafetyCheckAtomicSupabase({
      listingIdOrLegacy: parsed.data.listingId,
      verifierId: user!.id,
      trustLevel: parsed.data.trustLevel,
      exitClear: parsed.data.exitClear,
      electricalSafeVisual: parsed.data.electricalSafeVisual,
      lightingAdequate: parsed.data.lightingAdequate,
      waterCleanVisual: parsed.data.waterCleanVisual,
      lockableDoors: parsed.data.lockableDoors,
      phoneVerified: parsed.data.phoneVerified,
      ownerIdChecked: parsed.data.ownerIdChecked,
      siteVisited: parsed.data.siteVisited,
      notes: parsed.data.notes ?? ""
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
    }
    return NextResponse.json(result, { status: 201 });
  }

  const db = getDB();
  const stay = db.stays.find((s) => s.id === parsed.data.listingId);
  if (!stay) return NextResponse.json({ error: "Listing not found" }, { status: 404 });

  const check = {
    id: generateId("chk"),
    listingId: stay.id,
    verifierId: user!.id,
    verifierName: user!.fullName,
    exitClear: parsed.data.exitClear,
    electricalSafeVisual: parsed.data.electricalSafeVisual,
    lightingAdequate: parsed.data.lightingAdequate,
    waterCleanVisual: parsed.data.waterCleanVisual,
    lockableDoors: parsed.data.lockableDoors,
    phoneVerified: parsed.data.phoneVerified,
    ownerIdChecked: parsed.data.ownerIdChecked,
    siteVisited: parsed.data.siteVisited,
    notes: parsed.data.notes ?? "",
    disclaimer: "Visual check only, not a structural safety certificate.",
    checkedAt: new Date().toISOString()
  };

  db.safetyChecks = [check, ...db.safetyChecks.filter((c) => c.listingId !== stay.id)];
  stay.trustLevel = parsed.data.trustLevel;
  stay.trustExpiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

  appendAuditLog(db, {
    actorId: user!.id,
    actorName: user!.fullName,
    action: "SAFETY_CHECK_COMPLETED",
    entityType: "listing",
    entityId: stay.id,
    metadata: { trustLevel: stay.trustLevel, visualOnly: true }
  });
  saveDB(db);
  return NextResponse.json({ safetyCheck: check, stay }, { status: 201 });
}
