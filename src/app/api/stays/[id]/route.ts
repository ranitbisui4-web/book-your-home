import { NextResponse } from "next/server";
import { z } from "zod";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  getStayDetailSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { calculateTrueMonthlyCost, evaluateVacancyStatus } from "@/modules/stays";

const patchSchema = z.object({
  action: z.enum(["confirm_vacancy", "approve", "reject", "hide", "set_trust"]),
  trustLevel: z.enum(["L0", "L1", "L2", "L3"]).optional()
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();

  if (isSupabaseStorageActive()) {
    const result = await getStayDetailSupabase(
      id,
      user ? { id: user.id, roles: user.roles } : null
    );
    if (result && "error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    if (result) return NextResponse.json(result);
  }

  const db = getDB();
  const stay = db.stays.find((s) => s.id === id);
  if (!stay) return NextResponse.json({ error: "Listing not found" }, { status: 404 });

  const status = evaluateVacancyStatus(stay.status, stay.lastVacancyConfirmedAt);
  const isPublic = status === "live" || status === "unconfirmed";
  const isPrivileged = Boolean(
    user &&
      (stay.ownerId === user.id ||
        hasRole(user, "admin") ||
        hasRole(user, "verifier"))
  );
  // Approved decision: restrict non-approved/hidden listings from public visibility
  if (!isPublic && !isPrivileged) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  const costBreakdown = calculateTrueMonthlyCost({
    rentMonthly: stay.rentMonthly,
    electricityMonthly: stay.electricityMonthly,
    waterWifiMonthly: stay.waterWifiMonthly,
    mealEstimateMonthly: stay.mealEstimateMonthly,
    maintenanceMonthly: stay.maintenanceMonthly,
    commuteMonthly: stay.commuteMonthly,
    deposit: stay.deposit,
    brokerFee: stay.brokerFee
  });

  const safetyCheck = db.safetyChecks.find((c) => c.listingId === stay.id) ?? null;
  const reviews = db.reviews.filter((r) => r.targetType === "stay" && r.targetId === stay.id);
  const area = db.areas.find((a) => a.id === stay.areaId) ?? null;
  const activeHolds = db.stayRequests.filter(
    (r) => r.listingId === stay.id && r.status === "held"
  );

  return NextResponse.json({
    stay: { ...stay, status, costBreakdown, safetyCheck, area },
    reviews,
    heldBedIds: activeHolds.map((h) => h.bedId)
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = getDB();
  const stay = db.stays.find((s) => s.id === id);
  if (!stay) return NextResponse.json({ error: "Listing not found" }, { status: 404 });

  const body: unknown = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const isOwner = stay.ownerId === user.id;
  const isAdmin = hasRole(user, "admin");

  if (parsed.data.action === "confirm_vacancy") {
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    stay.lastVacancyConfirmedAt = new Date().toISOString();
    if (stay.status === "unconfirmed" || stay.status === "hidden") {
      stay.status = "live";
    }
    appendAuditLog(db, {
      actorId: user.id,
      actorName: user.fullName,
      action: "VACANCY_CONFIRMED",
      entityType: "listing",
      entityId: stay.id,
      metadata: {}
    });
    saveDB(db);
    return NextResponse.json({ stay });
  }

  if (!isAdmin) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  if (parsed.data.action === "approve") {
    stay.status = "live";
    stay.lastVacancyConfirmedAt = new Date().toISOString();
    if (parsed.data.trustLevel) {
      stay.trustLevel = parsed.data.trustLevel;
      stay.trustExpiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
    }
  } else if (parsed.data.action === "reject") {
    stay.status = "rejected";
  } else if (parsed.data.action === "hide") {
    stay.status = "hidden";
  } else if (parsed.data.action === "set_trust" && parsed.data.trustLevel) {
    stay.trustLevel = parsed.data.trustLevel;
    stay.trustExpiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
  }

  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: `LISTING_${parsed.data.action.toUpperCase()}`,
    entityType: "listing",
    entityId: stay.id,
    metadata: { trustLevel: stay.trustLevel, status: stay.status }
  });
  saveDB(db);
  return NextResponse.json({ stay });
}
