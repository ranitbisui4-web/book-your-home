import { NextResponse } from "next/server";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  getUserScopedSupabase,
  isMessMemberSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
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

  const expenseDate = parsed.data.expenseDate ?? getISTParts().dateKey;
  const monthKey = expenseDate.slice(0, 7);

  if (isSupabaseStorageActive()) {
    const membership = await isMessMemberSupabase(parsed.data.messId, user.id);
    if (!membership.messId) {
      return NextResponse.json({ error: "Mess group not found" }, { status: 404 });
    }
    if (!membership.isMember && !hasRole(user, "admin")) {
      return NextResponse.json(
        { error: "Only members of this mess group can add expenses." },
        { status: 403 }
      );
    }
    const client = await getUserScopedSupabase();
    if (!client) return NextResponse.json({ error: "Supabase unavailable" }, { status: 503 });

    const { data: locked } = await client
      .from("month_closes")
      .select("id")
      .eq("mess_id", membership.messId)
      .eq("month_key", monthKey)
      .eq("locked", true)
      .maybeSingle();
    if (locked) {
      return NextResponse.json(
        { error: "This month is already closed and locked. Add adjustments to the new month." },
        { status: 409 }
      );
    }

    const { data: created, error } = await client
      .from("market_expenses")
      .insert({
        mess_id: membership.messId,
        month_key: monthKey,
        paid_by_user_id: user.id,
        amount: parsed.data.amount,
        description: parsed.data.description,
        bill_photo_url: parsed.data.billPhotoUrl ?? "",
        source: "manual",
        expense_date: expenseDate
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ expense: created }, { status: 201 });
  }

  const db = getDB();
  const group = db.messGroups.find((g) => g.id === parsed.data.messId);
  if (!group) return NextResponse.json({ error: "Mess group not found" }, { status: 404 });

  if (!group.memberIds.includes(user.id) && !hasRole(user, "admin")) {
    return NextResponse.json(
      { error: "Only members of this mess group can add expenses." },
      { status: 403 }
    );
  }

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
