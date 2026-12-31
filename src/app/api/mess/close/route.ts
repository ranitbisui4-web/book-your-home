import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  closeMessMonthAtomicSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { calculateMessStatement, closeMonthSchema } from "@/modules/mess";
import { generateId } from "@/lib/utils";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body: unknown = await req.json();
  const parsed = closeMonthSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  if (isSupabaseStorageActive()) {
    const result = await closeMessMonthAtomicSupabase({
      messIdOrLegacy: parsed.data.messId,
      monthKey: parsed.data.monthKey,
      actorId: user.id
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
    }
    return NextResponse.json(result, { status: 201 });
  }

  const db = getDB();
  const group = db.messGroups.find((g) => g.id === parsed.data.messId);
  if (!group) return NextResponse.json({ error: "Mess group not found" }, { status: 404 });

  if (group.managerId !== user.id && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Only the mess manager or admin can close the month." }, { status: 403 });
  }

  const existing = db.monthCloses.find(
    (mc) => mc.messId === group.id && mc.monthKey === parsed.data.monthKey
  );
  if (existing) {
    return NextResponse.json({ error: "Month is already closed." }, { status: 409 });
  }

  const expenses = db.marketExpenses.filter(
    (e) => e.messId === group.id && e.monthKey === parsed.data.monthKey
  );
  const totalSpending = expenses.reduce((s, e) => s + e.amount, 0);
  const members = group.memberIds.map((uid) => {
    const u = db.users.find((x) => x.id === uid);
    const marks = db.mealMarks.filter(
      (m) => m.messId === group.id && m.memberId === uid && m.mealDate.startsWith(parsed.data.monthKey)
    );
    const meals = marks.reduce((s, m) => s + m.breakfast + m.lunch + m.dinner, 0);
    const alreadySpent = expenses
      .filter((e) => e.paidByUserId === uid)
      .reduce((s, e) => s + e.amount, 0);
    return { memberId: uid, userId: uid, name: u?.fullName ?? "Member", meals, alreadySpent };
  });

  const statement = calculateMessStatement({
    messId: group.id,
    monthKey: parsed.data.monthKey,
    fixedCostMonthly: group.fixedCostMonthly,
    locked: true,
    members,
    totalSpending
  });

  const closeRecord = {
    id: generateId("mc"),
    messId: group.id,
    monthKey: parsed.data.monthKey,
    totalSpending: statement.totalSpending,
    totalMeals: statement.totalMeals,
    mealRate: statement.mealRate,
    fixedCostPerMember: statement.fixedCostPerMember,
    closedBy: user.fullName,
    closedAt: new Date().toISOString(),
    locked: true
  };
  db.monthCloses.unshift(closeRecord);

  // Rotate mess manager for the next month (Section 5.2 rule)
  const idx = group.memberIds.indexOf(group.managerId);
  const nextManager = group.memberIds[(idx + 1) % group.memberIds.length];
  if (nextManager) group.managerId = nextManager;

  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: "MESS_MONTH_CLOSED",
    entityType: "month_close",
    entityId: closeRecord.id,
    metadata: { monthKey: closeRecord.monthKey, mealRate: closeRecord.mealRate, rotatedManagerTo: group.managerId }
  });
  saveDB(db);

  return NextResponse.json({ monthClose: closeRecord, statement, nextManagerId: group.managerId }, { status: 201 });
}
