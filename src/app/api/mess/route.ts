import { NextResponse } from "next/server";
import { getDB } from "@/lib/store/db";
import { calculateMessStatement } from "@/modules/mess";

export async function GET(req: Request) {
  const db = getDB();
  const url = new URL(req.url);
  const messId = url.searchParams.get("messId") ?? db.messGroups[0]?.id ?? "mess_1";
  const group = db.messGroups.find((g) => g.id === messId);
  if (!group) return NextResponse.json({ error: "Mess group not found" }, { status: 404 });

  const monthKey = url.searchParams.get("monthKey") ?? group.activeMonth;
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
    return {
      memberId: uid,
      userId: uid,
      name: u?.fullName ?? "Member",
      meals,
      alreadySpent
    };
  });

  const statement = calculateMessStatement({
    messId: group.id,
    monthKey,
    fixedCostMonthly: group.fixedCostMonthly,
    locked: Boolean(closed?.locked),
    members,
    totalSpending
  });

  return NextResponse.json({
    groups: db.messGroups,
    group,
    managerName: db.users.find((u) => u.id === group.managerId)?.fullName ?? "Manager",
    statement,
    expenses,
    mealMarks: db.mealMarks.filter(
      (m) => m.messId === group.id && m.mealDate.startsWith(monthKey)
    ),
    monthCloses: db.monthCloses.filter((mc) => mc.messId === group.id)
  });
}
