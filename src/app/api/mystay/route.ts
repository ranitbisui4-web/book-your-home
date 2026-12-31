import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  getMyStayRecordsSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import {
  createComplaintSchema,
  createConditionReportSchema,
  createRentReceiptSchema
} from "@/modules/mystay";
import { generateId } from "@/lib/utils";

// Enforces strict privacy (TC-11: Student opens another student's receipts -> Access denied)
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDB();
  const url = new URL(req.url);
  const requestedStudentId = url.searchParams.get("studentId");

  const isAdmin = hasRole(user, "admin");
  const isOwner = hasRole(user, "owner");

  if (isSupabaseStorageActive()) {
    const result = await getMyStayRecordsSupabase({
      userId: user.id,
      isAdmin,
      requestedStudentId
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 403 });
    }
    return NextResponse.json(result);
  }

  if (requestedStudentId && requestedStudentId !== user.id && !isAdmin) {
    return NextResponse.json(
      { error: "Access denied. You can only view your own My Stay records." },
      { status: 403 }
    );
  }

  const conditionReports = isAdmin
    ? db.conditionReports
    : db.conditionReports.filter(
        (c) =>
          c.studentId === user.id ||
          (isOwner && db.stays.some((s) => s.id === c.propertyId && s.ownerId === user.id))
      );

  const rentReceipts = isAdmin
    ? db.rentReceipts
    : db.rentReceipts.filter((r) => r.studentId === user.id || r.ownerId === user.id);

  const complaints = isAdmin
    ? db.complaints
    : db.complaints.filter(
        (c) =>
          c.studentId === user.id ||
          (isOwner && db.stays.some((s) => s.id === c.propertyId && s.ownerId === user.id))
      );

  return NextResponse.json({
    conditionReports,
    rentReceipts,
    complaints,
    properties: db.stays.map((s) => ({ id: s.id, title: s.title, ownerId: s.ownerId }))
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as { kind?: string; data?: unknown };
  const db = getDB();

  if (body.kind === "condition_report") {
    const parsed = createConditionReportSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid report" }, { status: 400 });
    }
    const stay = db.stays.find((s) => s.id === parsed.data.propertyId);
    const report = {
      id: generateId("cond"),
      studentId: user.id,
      propertyTitle: stay?.title ?? "Selected Property",
      ...parsed.data,
      createdAt: new Date().toISOString()
    };
    db.conditionReports.unshift(report);
    saveDB(db);
    return NextResponse.json({ conditionReport: report }, { status: 201 });
  }

  if (body.kind === "rent_receipt") {
    const parsed = createRentReceiptSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid receipt" }, { status: 400 });
    }
    const stay = db.stays.find((s) => s.id === parsed.data.propertyId);
    const receipt = {
      id: generateId("rcpt"),
      studentId: user.id,
      studentName: user.fullName,
      ownerId: stay?.ownerId ?? "usr_owner_1",
      propertyId: parsed.data.propertyId,
      propertyTitle: stay?.title ?? "Selected Property",
      monthLabel: parsed.data.monthLabel,
      amount: parsed.data.amount,
      paymentMethod: parsed.data.paymentMethod,
      upiReference: parsed.data.upiReference ?? "",
      ownerConfirmed: false,
      ownerConfirmedAt: null,
      createdAt: new Date().toISOString()
    };
    db.rentReceipts.unshift(receipt);
    appendAuditLog(db, {
      actorId: user.id,
      actorName: user.fullName,
      action: "RENT_RECEIPT_LOGGED",
      entityType: "rent_receipt",
      entityId: receipt.id,
      metadata: { amount: receipt.amount, method: receipt.paymentMethod }
    });
    saveDB(db);
    return NextResponse.json({ rentReceipt: receipt }, { status: 201 });
  }

  if (body.kind === "complaint") {
    const parsed = createComplaintSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid complaint" }, { status: 400 });
    }
    const stay = db.stays.find((s) => s.id === parsed.data.propertyId);
    const complaint = {
      id: generateId("cmp"),
      studentId: user.id,
      studentName: user.fullName,
      propertyId: parsed.data.propertyId,
      propertyTitle: stay?.title ?? "Selected Property",
      title: parsed.data.title,
      description: parsed.data.description,
      photos: parsed.data.photos,
      status: "open" as const,
      ownerResponse: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    db.complaints.unshift(complaint);
    saveDB(db);
    return NextResponse.json({ complaint }, { status: 201 });
  }

  return NextResponse.json({ error: "Unknown record type" }, { status: 400 });
}
