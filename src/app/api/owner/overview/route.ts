import { NextResponse } from "next/server";
import { getDB } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import { evaluateVacancyStatus } from "@/modules/stays";

export async function GET() {
  const user = await getCurrentUser();
  if (!hasRole(user, "owner") && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Owner or admin role required." }, { status: 403 });
  }
  const db = getDB();
  const isAdmin = hasRole(user, "admin");
  const stays = (isAdmin ? db.stays : db.stays.filter((s) => s.ownerId === user!.id)).map((s) => ({
    ...s,
    computedStatus: evaluateVacancyStatus(s.status, s.lastVacancyConfirmedAt)
  }));
  const stayIds = new Set(stays.map((s) => s.id));
  const requests = db.stayRequests
    .filter((r) => stayIds.has(r.listingId))
    .map((r) => ({
      ...r,
      stayTitle: db.stays.find((s) => s.id === r.listingId)?.title ?? r.listingId,
      bedLabel:
        db.stays.find((s) => s.id === r.listingId)?.beds.find((b) => b.id === r.bedId)?.label ?? r.bedId
    }));
  const receipts = db.rentReceipts.filter((rc) => stayIds.has(rc.propertyId));
  const complaints = db.complaints.filter((c) => stayIds.has(c.propertyId));

  const demandByArea = db.areas.map((a) => {
    const events = db.searchDemand.filter((d) => d.areaId === a.id);
    const avgBudget =
      events.length > 0
        ? Math.round(events.reduce((s, e) => s + e.maxRent, 0) / events.length)
        : 0;
    return { areaId: a.id, areaName: a.name, searches: events.length, avgBudget };
  });

  return NextResponse.json({ stays, requests, receipts, complaints, demandByArea, areas: db.areas });
}
