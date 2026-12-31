import { NextResponse } from "next/server";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  updateComplaintSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { updateComplaintSchema } from "@/modules/mystay";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;

  if (isSupabaseStorageActive()) {
    const body: unknown = await req.json();
    const parsed = updateComplaintSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    const result = await updateComplaintSupabase({
      complaintIdOrLegacy: id,
      status: parsed.data.status,
      ownerResponse: parsed.data.ownerResponse
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 403 });
    }
    return NextResponse.json(result);
  }

  const db = getDB();
  const complaint = db.complaints.find((c) => c.id === id);
  if (!complaint) return NextResponse.json({ error: "Complaint not found" }, { status: 404 });

  const isOwner = db.stays.some((s) => s.id === complaint.propertyId && s.ownerId === user.id);
  if (!isOwner && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body: unknown = await req.json();
  const parsed = updateComplaintSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid update" }, { status: 400 });

  complaint.status = parsed.data.status;
  if (parsed.data.ownerResponse !== undefined) {
    complaint.ownerResponse = parsed.data.ownerResponse;
  }
  complaint.updatedAt = new Date().toISOString();
  saveDB(db);
  return NextResponse.json({ complaint });
}
