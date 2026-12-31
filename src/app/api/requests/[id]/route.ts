import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  acceptStayHoldAtomicSupabase,
  moveInStayAtomicSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { HOLD_DURATION_HOURS, stayRequestActionSchema } from "@/modules/stays";

// Atomic hold constraint matching PostgreSQL unique partial indexes:
// one_hold_per_bed and one_hold_per_student (TC-04)
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body: unknown = await req.json();
  const parsed = stayRequestActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  if (isSupabaseStorageActive() && (parsed.data.action === "accept" || parsed.data.action === "move_in")) {
    const result =
      parsed.data.action === "accept"
        ? await acceptStayHoldAtomicSupabase({
            requestIdOrLegacy: id,
            actorId: user.id,
            holdHours: HOLD_DURATION_HOURS
          })
        : await moveInStayAtomicSupabase({
            requestIdOrLegacy: id,
            actorId: user.id
          });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
    }
    return NextResponse.json(result);
  }

  const db = getDB();
  const stayReq = db.stayRequests.find((r) => r.id === id);
  if (!stayReq) return NextResponse.json({ error: "Request not found" }, { status: 404 });

  const stay = db.stays.find((s) => s.id === stayReq.listingId);
  if (!stay) return NextResponse.json({ error: "Listing not found" }, { status: 404 });

  const isOwner = stay.ownerId === user.id || hasRole(user, "admin");
  const isStudent = stayReq.studentId === user.id;

  if (parsed.data.action === "withdraw") {
    if (!isStudent && !isOwner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    stayReq.status = "withdrawn";
    saveDB(db);
    return NextResponse.json({ request: stayReq });
  }

  if (!isOwner) return NextResponse.json({ error: "Only owner can accept or refuse" }, { status: 403 });

  if (parsed.data.action === "accept") {
    // Check one_hold_per_bed
    const bedHeld = db.stayRequests.find(
      (r) =>
        r.id !== stayReq.id &&
        r.bedId === stayReq.bedId &&
        r.status === "held" &&
        (!r.holdExpiresAt || new Date(r.holdExpiresAt).getTime() > Date.now())
    );
    if (bedHeld) {
      return NextResponse.json(
        { error: "This bed already has an active 48-hour hold for another student." },
        { status: 409 }
      );
    }

    // Check one_hold_per_student
    const studentHeld = db.stayRequests.find(
      (r) =>
        r.id !== stayReq.id &&
        r.studentId === stayReq.studentId &&
        r.status === "held" &&
        (!r.holdExpiresAt || new Date(r.holdExpiresAt).getTime() > Date.now())
    );
    if (studentHeld) {
      return NextResponse.json(
        { error: "This student already holds another bed." },
        { status: 409 }
      );
    }

    stayReq.status = "held";
    stayReq.holdExpiresAt = new Date(
      Date.now() + HOLD_DURATION_HOURS * 60 * 60 * 1000
    ).toISOString();
  } else if (parsed.data.action === "refuse") {
    stayReq.status = "refused";
  } else if (parsed.data.action === "move_in") {
    stayReq.status = "moved_in";
    const bed = stay.beds.find((b) => b.id === stayReq.bedId);
    if (bed) bed.isOccupied = true;
  }

  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: `BED_REQUEST_${parsed.data.action.toUpperCase()}`,
    entityType: "stay_request",
    entityId: stayReq.id,
    metadata: { bedId: stayReq.bedId, studentId: stayReq.studentId }
  });
  saveDB(db);
  return NextResponse.json({ request: stayReq });
}
