import { NextResponse } from "next/server";
import {
  COOKIE_NAME,
  SUPABASE_ACCESS_COOKIE,
  SUPABASE_REFRESH_COOKIE,
  getCurrentUser
} from "@/lib/auth/session";
import {
  anonymizeUserAccountDpdpSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";

// DPDP-compliant account anonymization: removes personal PII & active access
// while preserving legally required historical financial and audit records.
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (isSupabaseStorageActive()) {
    const result = await anonymizeUserAccountDpdpSupabase(user.id);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 500 });
    }
  } else {
    const db = getDB();
    const target = db.users.find((u) => u.id === user.id);
    if (target) {
      target.fullName = "Deleted User";
      target.email = `deleted-${user.id}@anonymized.campusnest.invalid`;
      target.phone = "";
      target.course = "";
      target.emailAlerts = false;
      target.pushAlerts = false;
      target.banned = true;
      target.blockedUntil = null;
      target.roles = [];
    }
    db.shortlists = db.shortlists.filter((s) => s.studentId !== user.id);
    db.wantedBooks = db.wantedBooks.filter((w) => w.studentId !== user.id);
    appendAuditLog(db, {
      actorId: user.id,
      actorName: "System (DPDP)",
      action: "USER_DATA_ANONYMIZED_DPDP",
      entityType: "profile",
      entityId: user.id,
      metadata: { financialRecordsPreserved: true }
    });
    saveDB(db);
  }

  const res = NextResponse.json({ anonymized: true, deleted: true });
  res.cookies.delete(COOKIE_NAME);
  res.cookies.delete(SUPABASE_ACCESS_COOKIE);
  res.cookies.delete(SUPABASE_REFRESH_COOKIE);
  return res;
}
