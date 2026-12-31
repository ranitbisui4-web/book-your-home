import { NextResponse } from "next/server";
import { getDB } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  getMessStatementSupabase,
  isMessMemberSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { calculateMessStatement } from "@/modules/mess";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to view mess statements." }, { status: 401 });
  }

  const { id } = await context.params;
  const url = new URL(req.url);
  const monthKeyParam = url.searchParams.get("monthKey");

  if (isSupabaseStorageActive()) {
    const membership = await isMessMemberSupabase(id, user.id);
    if (!membership.messId) {
      return NextResponse.json({ error: "Mess group not found" }, { status: 404 });
    }
    if (!membership.isMember && !hasRole(user, "admin")) {
      return NextResponse.json(
        { error: "Access denied. Only members of this mess group can view its statement." },
        { status: 403 }
      );
    }
    const result = await getMessStatementSupabase({
      messIdOrLegacy: id,
      monthKey: monthKeyParam
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
    }
    return NextResponse.json({ statement: result.statement, expenses: result.expenses });
  }

  const db = getDB();
  const group = db.messGroups.find((g) => g.id === id);
  if (!group) return NextResponse.json({ error: "Mess group not found" }, { status: 404 });

  if (!group.memberIds.includes(user.id) && !hasRole(user, "admin")) {
    return NextResponse.json(
      { error: "Access denied. Only members of this mess group can view its statement." },
      { status: 403 }
    );
  }

  const monthKey = monthKeyParam ?? group.activeMonth;
  const closed = db.monthCloses.find((mc) => mc.messId === group.id && mc.monthKey === monthKey);
  const expenses = db.marketExpenses.filter(
    (e) => e.messId === group.id && e.monthKey === monthKey
  );
  const totalSpending = expenses.reduce((sum, e) => sum + e.amount, 0);

  const members = group.memberIds.map((uid) => {
    const u = db.users.find((x) => x.id === uid);
    const marks = db.mealMarks.filter(
      (m) => m.messId === group.id && m.memberId === uid && m.mealDate.startsWith(monthKey)
    );
    const meals = marks.reduce((sum, m) => sum + m.breakfast + m.lunch + m.dinner, 0);
    const alreadySpent = expenses
      .filter((e) => e.paidByUserId === uid)
      .reduce((sum, e) => sum + e.amount, 0);
    return { memberId: uid, userId: uid, name: u?.fullName ?? "Member", meals, alreadySpent };
  });

  const statement = calculateMessStatement({
    messId: group.id,
    monthKey,
    fixedCostMonthly: group.fixedCostMonthly,
    locked: Boolean(closed?.locked),
    members,
    totalSpending
  });

  return NextResponse.json({ statement, expenses });
}
