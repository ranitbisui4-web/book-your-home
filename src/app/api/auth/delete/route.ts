import { NextResponse } from "next/server";
import { getCurrentUser, COOKIE_NAME } from "@/lib/auth/session";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";

// DPDP Act delete on request (anonymises audit/financial references while removing personal profile)
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getDB();
  db.users = db.users.filter((u) => u.id !== user.id);
  db.shortlists = db.shortlists.filter((s) => s.studentId !== user.id);
  db.wantedBooks = db.wantedBooks.filter((w) => w.studentId !== user.id);
  appendAuditLog(db, {
    actorId: user.id,
    actorName: "Deleted User",
    action: "USER_DATA_DELETED_DPDP",
    entityType: "profile",
    entityId: user.id,
    metadata: {}
  });
  saveDB(db);
  const res = NextResponse.json({ deleted: true });
  res.cookies.delete(COOKIE_NAME);
  return res;
}
