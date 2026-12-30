import { NextResponse } from "next/server";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import { canStudentEditMealDate, markMealSchema } from "@/modules/mess";
import { generateId } from "@/lib/utils";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body: unknown = await req.json();
  const parsed = markMealSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid meal mark payload" }, { status: 400 });
  }

  const db = getDB();
  const group = db.messGroups.find((g) => g.id === parsed.data.messId);
  if (!group) return NextResponse.json({ error: "Mess group not found" }, { status: 404 });

  const monthKey = parsed.data.mealDate.slice(0, 7);
  if (db.monthCloses.some((mc) => mc.messId === group.id && mc.monthKey === monthKey && mc.locked)) {
    return NextResponse.json({ error: "This month is locked. Later fixes go into the new month." }, { status: 409 });
  }

  const isManager = group.managerId === user.id || hasRole(user, "admin");
  if (!isManager && !canStudentEditMealDate(parsed.data.mealDate)) {
    return NextResponse.json(
      { error: "After 10 pm only the mess manager can change tomorrow's meal marks." },
      { status: 403 }
    );
  }

  // Unique index: one_meal_mark_per_day (member_id, meal_date)
  const existing = db.mealMarks.find(
    (m) =>
      m.messId === group.id &&
      m.memberId === parsed.data.memberId &&
      m.mealDate === parsed.data.mealDate
  );

  if (existing) {
    existing.breakfast = parsed.data.breakfast;
    existing.lunch = parsed.data.lunch;
    existing.dinner = parsed.data.dinner;
    existing.updatedBy = user.id;
    existing.updatedAt = new Date().toISOString();
    saveDB(db);
    return NextResponse.json({ mealMark: existing });
  }

  const created = {
    id: generateId("mm"),
    messId: group.id,
    memberId: parsed.data.memberId,
    mealDate: parsed.data.mealDate,
    breakfast: parsed.data.breakfast,
    lunch: parsed.data.lunch,
    dinner: parsed.data.dinner,
    updatedBy: user.id,
    updatedAt: new Date().toISOString()
  };
  db.mealMarks.push(created);
  saveDB(db);
  return NextResponse.json({ mealMark: created }, { status: 201 });
}
