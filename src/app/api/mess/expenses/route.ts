import { NextResponse } from "next/server";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser } from "@/lib/auth/session";
import { addExpenseSchema } from "@/modules/mess";
import { generateId, getISTParts } from "@/lib/utils";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body: unknown = await req.json();
  const parsed = addExpenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid expense" }, { status: 400 });
  }

  const db = getDB();
  const group = db.messGroups.find((g) => g.id === parsed.data.messId);
  if (!group) return NextResponse.json({ error: "Mess group not found" }, { status: 404 });

  const expenseDate = parsed.data.expenseDate ?? getISTParts().dateKey;
  const monthKey = expenseDate.slice(0, 7);

  if (db.monthCloses.some((mc) => mc.messId === group.id && mc.monthKey === monthKey && mc.locked)) {
    return NextResponse.json(
      { error: "This month is already closed and locked. Add adjustments to the new month." },
      { status: 409 }
    );
  }

  const exp = {
    id: generateId("exp"),
    messId: group.id,
    monthKey,
    paidByUserId: user.id,
    paidByName: user.fullName,
    amount: parsed.data.amount,
    description: parsed.data.description,
    billPhotoUrl: parsed.data.billPhotoUrl ?? "",
    source: "manual" as const,
    expenseDate,
    createdAt: new Date().toISOString()
  };

  db.marketExpenses.unshift(exp);
  saveDB(db);
  return NextResponse.json({ expense: exp }, { status: 201 });
}
