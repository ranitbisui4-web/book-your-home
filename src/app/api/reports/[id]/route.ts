import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  isSupabaseStorageActive,
  resolveReportWithStrikeAtomicSupabase
} from "@/lib/store/supabase";
import { nextStrikeAction, resolveReportSchema } from "@/modules/reports";
import { generateId } from "@/lib/utils";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!hasRole(user, "admin")) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  const { id } = await context.params;
  const body: unknown = await req.json();
  const parsed = resolveReportSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid resolution" }, { status: 400 });

  if (isSupabaseStorageActive()) {
    const result = await resolveReportWithStrikeAtomicSupabase({
      reportIdOrLegacy: id,
      status: parsed.data.status,
      resolutionNote: parsed.data.resolutionNote,
      issueStrike: parsed.data.issueStrike,
      immediateBan: parsed.data.immediateBan ?? false,
      adminId: user!.id
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
    }
    return NextResponse.json(result);
  }

  const db = getDB();
  const report = db.reports.find((r) => r.id === id);
  if (!report) return NextResponse.json({ error: "Report not found" }, { status: 404 });

  report.status = parsed.data.status;
  report.resolutionNote = parsed.data.resolutionNote;
  report.updatedAt = new Date().toISOString();

  if (parsed.data.issueStrike) {
    let targetUserId: string | undefined;
    if (report.targetType === "user") targetUserId = report.targetId;
    if (report.targetType === "listing") {
      targetUserId = db.stays.find((s) => s.id === report.targetId)?.ownerId;
    }
    if (report.targetType === "book_listing") {
      targetUserId = db.bookListings.find((b) => b.id === report.targetId)?.sellerId;
    }
    const targetUser = db.users.find((u) => u.id === targetUserId);
    if (targetUser) {
      const outcome = nextStrikeAction(targetUser.strikeCount, parsed.data.immediateBan);
      targetUser.strikeCount = outcome.strikeNumber;
      targetUser.blockedUntil = outcome.blockedUntil;
      targetUser.banned = outcome.banned;
      report.strikeIssued = true;
      db.strikes.unshift({
        id: generateId("stk"),
        userId: targetUser.id,
        userName: targetUser.fullName,
        reportId: report.id,
        strikeNumber: outcome.strikeNumber,
        action: outcome.action,
        reason: parsed.data.resolutionNote,
        issuedBy: user!.fullName,
        issuedAt: new Date().toISOString()
      });
    }
  }

  appendAuditLog(db, {
    actorId: user!.id,
    actorName: user!.fullName,
    action: "REPORT_RESOLVED",
    entityType: "report",
    entityId: report.id,
    metadata: { status: report.status, strikeIssued: report.strikeIssued }
  });
  saveDB(db);
  return NextResponse.json({ report });
}
