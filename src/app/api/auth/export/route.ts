import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getDB } from "@/lib/store/db";

// DPDP Act data export right
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getDB();
  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    profile: user,
    stayRequests: db.stayRequests.filter((r) => r.studentId === user.id),
    conditionReports: db.conditionReports.filter((c) => c.studentId === user.id),
    rentReceipts: db.rentReceipts.filter((r) => r.studentId === user.id || r.ownerId === user.id),
    complaints: db.complaints.filter((c) => c.studentId === user.id),
    vegOrders: db.vegOrders.filter((o) => o.studentId === user.id),
    bookListings: db.bookListings.filter((b) => b.sellerId === user.id)
  });
}
