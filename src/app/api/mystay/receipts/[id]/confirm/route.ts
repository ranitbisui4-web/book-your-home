import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  confirmRentReceiptSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;

  if (isSupabaseStorageActive()) {
    const result = await confirmRentReceiptSupabase(id);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 403 });
    }
    return NextResponse.json(result);
  }

  const db = getDB();
  const receipt = db.rentReceipts.find((r) => r.id === id);
  if (!receipt) return NextResponse.json({ error: "Receipt not found" }, { status: 404 });

  if (receipt.ownerId !== user.id && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Only the property owner can confirm rent." }, { status: 403 });
  }

  receipt.ownerConfirmed = true;
  receipt.ownerConfirmedAt = new Date().toISOString();
  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: "RENT_RECEIPT_CONFIRMED",
    entityType: "rent_receipt",
    entityId: receipt.id,
    metadata: { amount: receipt.amount }
  });
  saveDB(db);
  return NextResponse.json({ rentReceipt: receipt });
}
