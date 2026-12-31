import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, isUserBlocked } from "@/lib/auth/session";
import {
  createStayRequestSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { createStayRequestSchema } from "@/modules/stays";
import { generateId } from "@/lib/utils";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in as a student." }, { status: 401 });
  if (isUserBlocked(user)) {
    return NextResponse.json({ error: "Your account is currently blocked." }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDB();
  const stay = db.stays.find((s) => s.id === id);
  if (!stay) return NextResponse.json({ error: "Listing not found" }, { status: 404 });

  const body: unknown = await req.json();
  const parsed = createStayRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  if (isSupabaseStorageActive()) {
    const result = await createStayRequestSupabase({
      listingIdOrLegacy: id,
      bedIdOrLegacy: parsed.data.bedId,
      studentId: user.id,
      message: parsed.data.message ?? "Interested in seeing the room before paying."
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
    }
    return NextResponse.json({ request: result.request }, { status: 201 });
  }

  const bed = stay.beds.find((b) => b.id === parsed.data.bedId);
  if (!bed) return NextResponse.json({ error: "Bed not found" }, { status: 404 });
  if (bed.isOccupied) {
    return NextResponse.json({ error: "This bed is already occupied." }, { status: 409 });
  }

  // Enforce one active hold per student and per bed (Section 4.4 / 5.1)
  const studentHold = db.stayRequests.find(
    (r) => r.studentId === user.id && r.status === "held" && (!r.holdExpiresAt || new Date(r.holdExpiresAt).getTime() > Date.now())
  );
  if (studentHold) {
    return NextResponse.json(
      { error: "You already hold one bed. A student can hold only one bed at a time." },
      { status: 409 }
    );
  }

  const duplicate = db.stayRequests.find(
    (r) =>
      r.bedId === bed.id &&
      r.studentId === user.id &&
      (r.status === "pending" || r.status === "held")
  );
  if (duplicate) {
    return NextResponse.json({ error: "You already requested this bed." }, { status: 409 });
  }

  const newReq = {
    id: generateId("req"),
    listingId: stay.id,
    bedId: bed.id,
    studentId: user.id,
    studentName: user.fullName,
    message: parsed.data.message ?? "Interested in seeing the room before paying.",
    status: "pending" as const,
    holdExpiresAt: null,
    createdAt: new Date().toISOString()
  };
  db.stayRequests.unshift(newReq);
  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: "BED_REQUEST_CREATED",
    entityType: "stay_request",
    entityId: newReq.id,
    metadata: { listingId: stay.id, bedId: bed.id }
  });
  saveDB(db);

  return NextResponse.json({ request: newReq }, { status: 201 });
}
