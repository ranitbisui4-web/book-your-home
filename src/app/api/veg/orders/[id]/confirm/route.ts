import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  confirmVegDeliveryAtomicSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { confirmVegDeliverySchema, verifyDeliveryCode } from "@/modules/veg";
import { generateId, getISTParts } from "@/lib/utils";

// TC-08: Wrong delivery code -> Order not marked delivered
// Also automatically records delivered mess-linked orders into Mess Accounts (Section 5.3)
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!hasRole(user, "delivery_partner") && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Only delivery partners or admins can confirm delivery." }, { status: 403 });
  }

  const { id } = await context.params;
  const body: unknown = await req.json();
  const parsed = confirmVegDeliverySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter the student's 4-digit delivery code." }, { status: 400 });
  }

  if (isSupabaseStorageActive()) {
    const result = await confirmVegDeliveryAtomicSupabase({
      orderIdOrLegacy: id,
      deliveryCode: parsed.data.deliveryCode,
      markPaid: parsed.data.markPaid,
      partnerId: user!.id
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
    }
    return NextResponse.json(result);
  }

  const db = getDB();
  const order = db.vegOrders.find((o) => o.id === id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  if (!verifyDeliveryCode(order.deliveryCode, parsed.data.deliveryCode)) {
    return NextResponse.json(
      { error: "Wrong delivery code. Order was NOT marked delivered." },
      { status: 400 }
    );
  }

  order.status = "delivered";
  order.paid = parsed.data.markPaid;
  order.deliveredAt = new Date().toISOString();

  // Auto-add to Mess Accounts if order is linked to a mess group (S10 US-35)
  let linkedExpense = null;
  if (order.messId) {
    const group = db.messGroups.find((g) => g.id === order.messId);
    if (group) {
      const { dateKey, monthKey } = getISTParts();
      const exists = db.marketExpenses.some((e) => e.vegOrderId === order.id);
      if (!exists) {
        linkedExpense = {
          id: generateId("exp"),
          messId: group.id,
          monthKey,
          paidByUserId: order.studentId,
          paidByName: order.studentName,
          amount: order.total,
          description: `CampusNest Veg Order (${order.items.map((i) => i.name).slice(0, 3).join(", ")})`,
          billPhotoUrl: "",
          source: "veg_order" as const,
          vegOrderId: order.id,
          expenseDate: dateKey,
          createdAt: new Date().toISOString()
        };
        db.marketExpenses.unshift(linkedExpense);
      }
    }
  }

  appendAuditLog(db, {
    actorId: user!.id,
    actorName: user!.fullName,
    action: "VEG_ORDER_DELIVERED",
    entityType: "veg_order",
    entityId: order.id,
    metadata: { paid: order.paid, addedToMess: Boolean(linkedExpense) }
  });
  saveDB(db);

  return NextResponse.json({ order, linkedExpense });
}
