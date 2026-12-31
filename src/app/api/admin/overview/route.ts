import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  isSupabaseStorageActive,
  runVacancyStalenessJobSupabase
} from "@/lib/store/supabase";
import { evaluateVacancyStatus } from "@/modules/stays";

export async function GET() {
  const user = await getCurrentUser();
  if (!hasRole(user, "admin") && !hasRole(user, "verifier")) {
    return NextResponse.json({ error: "Admin or verifier role required." }, { status: 403 });
  }

  const db = getDB();
  const staysWithStatus = db.stays.map((s) => ({
    ...s,
    computedStatus: evaluateVacancyStatus(s.status, s.lastVacancyConfirmedAt)
  }));

  // Demand summary for owner/admin insights
  const demandByArea = db.areas.map((a) => {
    const events = db.searchDemand.filter((d) => d.areaId === a.id);
    const avgBudget =
      events.length > 0
        ? Math.round(events.reduce((s, e) => s + e.maxRent, 0) / events.length)
        : 0;
    return { areaId: a.id, areaName: a.name, searches: events.length, avgBudget };
  });

  return NextResponse.json({
    stays: staysWithStatus,
    users: db.users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      roles: u.roles,
      strikeCount: u.strikeCount,
      blockedUntil: u.blockedUntil,
      banned: u.banned
    })),
    reports: db.reports,
    strikes: db.strikes,
    sponsors: db.sponsors,
    auditLogs: db.auditLogs.slice(0, 60),
    outbox: db.outbox.slice(0, 20),
    vegItems: db.vegItems,
    vegPriceDate: db.vegPriceDate,
    demandByArea,
    metrics: {
      liveListings: staysWithStatus.filter((s) => s.computedStatus === "live").length,
      unconfirmedListings: staysWithStatus.filter((s) => s.computedStatus === "unconfirmed").length,
      hiddenStaleListings: staysWithStatus.filter((s) => s.computedStatus === "hidden").length,
      pendingApproval: staysWithStatus.filter((s) => s.computedStatus === "pending").length,
      openReports: db.reports.filter((r) => r.status === "open").length,
      vegOrdersTomorrow: db.vegOrders.length,
      activeBooks: db.bookListings.filter((b) => b.status === "for_sale" || b.status === "free").length
    }
  });
}

// Run staleness check job manually (TC-05)
export async function POST() {
  const user = await getCurrentUser();
  if (!hasRole(user, "admin")) {
    return NextResponse.json({ error: "Admin role required." }, { status: 403 });
  }
  if (isSupabaseStorageActive()) {
    const result = await runVacancyStalenessJobSupabase(user!.id);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 500 });
    }
    return NextResponse.json(result);
  }
  const db = getDB();
  let markedUnconfirmed = 0;
  let markedHidden = 0;
  for (const s of db.stays) {
    const next = evaluateVacancyStatus(s.status, s.lastVacancyConfirmedAt);
    if (next !== s.status) {
      if (next === "unconfirmed") markedUnconfirmed++;
      if (next === "hidden") markedHidden++;
      s.status = next;
    }
  }
  appendAuditLog(db, {
    actorId: user!.id,
    actorName: user!.fullName,
    action: "STALENESS_JOB_EXECUTED",
    entityType: "system",
    entityId: "vacancy_check",
    metadata: { markedUnconfirmed, markedHidden }
  });
  saveDB(db);
  return NextResponse.json({ markedUnconfirmed, markedHidden });
}
