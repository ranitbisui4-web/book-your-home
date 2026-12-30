import { NextResponse } from "next/server";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import { isMarketPriceAlertNeeded, VEG_PARTNER_GUARANTEE } from "@/modules/veg";
import { z } from "zod";

export async function GET() {
  const user = await getCurrentUser();
  if (!hasRole(user, "delivery_partner") && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Delivery partner or admin role required." }, { status: 403 });
  }

  const db = getDB();
  const activeOrders = db.vegOrders.filter((o) =>
    ["placed", "locked", "on_the_way", "delivered", "problem"].includes(o.status)
  );

  // Aggregate combined shopping list
  const agg = new Map<
    string,
    { vegItemId: string; name: string; nameBn: string; unit: string; totalQty: number; boardPrice: number }
  >();

  for (const order of activeOrders.filter((o) => o.status !== "delivered")) {
    for (const item of order.items) {
      const existing = agg.get(item.vegItemId);
      if (existing) {
        existing.totalQty += item.quantity;
      } else {
        agg.set(item.vegItemId, {
          vegItemId: item.vegItemId,
          name: item.name,
          nameBn: item.nameBn,
          unit: item.unit,
          totalQty: item.quantity,
          boardPrice: item.unitPrice
        });
      }
    }
  }

  const totalFeesEarned = activeOrders.reduce((s, o) => s + o.deliveryFee, 0);

  return NextResponse.json({
    shoppingList: Array.from(agg.values()),
    bags: activeOrders.map((o) => ({
      id: o.id,
      studentName: o.studentName,
      status: o.status,
      gateNote: o.gateNote,
      paymentMethod: o.paymentMethod,
      total: o.total,
      deliveryFee: o.deliveryFee,
      paid: o.paid,
      outOfStockPref: o.outOfStockPref,
      items: o.items,
      runDate: o.runDate
    })),
    pilotGuarantee: VEG_PARTNER_GUARANTEE,
    totalFeesEarned,
    topUpNeeded: Math.max(0, VEG_PARTNER_GUARANTEE - totalFeesEarned)
  });
}

const priceCheckSchema = z.object({
  vegItemId: z.string(),
  actualMarketPrice: z.number().positive()
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!hasRole(user, "delivery_partner") && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body: unknown = await req.json();
  const parsed = priceCheckSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid price check" }, { status: 400 });
  const db = getDB();
  const item = db.vegItems.find((v) => v.id === parsed.data.vegItemId);
  if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

  const needsApproval = isMarketPriceAlertNeeded(item.pricePerUnit, parsed.data.actualMarketPrice);
  if (needsApproval) {
    db.outbox.unshift({
      id: `out_${Date.now()}`,
      channel: "push",
      eventType: "veg_price_alert_15pct",
      payload: {
        itemName: item.name,
        boardPrice: item.pricePerUnit,
        actualPrice: parsed.data.actualMarketPrice
      },
      sentAt: null,
      createdAt: new Date().toISOString()
    });
    saveDB(db);
  }
  return NextResponse.json({
    itemName: item.name,
    boardPrice: item.pricePerUnit,
    actualMarketPrice: parsed.data.actualMarketPrice,
    needsStudentApproval: needsApproval,
    message: needsApproval
      ? "Price is >15% above the published board. Ask the student before buying."
      : "Within 15% of the board price. Safe to buy."
  });
}
