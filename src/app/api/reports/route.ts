import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import { createReportSchema } from "@/modules/reports";
import { generateId } from "@/lib/utils";
import { checkRateLimit, getRequestClientKey } from "@/lib/security/rate-limit";

// TC-12: Report a listing -> Appears in the admin queue
export async function GET() {
  const user = await getCurrentUser();
  if (!hasRole(user, "admin")) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }
  const db = getDB();
  return NextResponse.json({ reports: db.reports, strikes: db.strikes });
}

export async function POST(req: Request) {
  const rl = checkRateLimit(getRequestClientKey(req, "reports_create"), 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many reports submitted. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to report." }, { status: 401 });

  const body: unknown = await req.json();
  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a clear reason for reporting." }, { status: 400 });
  }

  const db = getDB();
  let targetLabel = parsed.data.targetId;
  if (parsed.data.targetType === "listing") {
    targetLabel = db.stays.find((s) => s.id === parsed.data.targetId)?.title ?? parsed.data.targetId;
  } else if (parsed.data.targetType === "book_listing") {
    targetLabel = db.bookListings.find((b) => b.id === parsed.data.targetId)?.title ?? parsed.data.targetId;
  } else if (parsed.data.targetType === "user") {
    targetLabel = db.users.find((u) => u.id === parsed.data.targetId)?.fullName ?? parsed.data.targetId;
  }

  const report = {
    id: generateId("rep"),
    reporterId: user.id,
    reporterName: user.fullName,
    targetType: parsed.data.targetType,
    targetId: parsed.data.targetId,
    targetLabel,
    reason: parsed.data.reason,
    details: parsed.data.details ?? "",
    status: "open" as const,
    resolutionNote: "",
    strikeIssued: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.reports.unshift(report);
  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: "REPORT_SUBMITTED",
    entityType: parsed.data.targetType,
    entityId: parsed.data.targetId,
    metadata: { reason: parsed.data.reason }
  });
  saveDB(db);
  return NextResponse.json({ report }, { status: 201 });
}
