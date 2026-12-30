import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  isBeforeVegCutoff,
  placeVegOrderSchema,
  VEG_DELIVERY_FEE,
  VEG_MAX_UNPAID_ORDERS,
  VEG_MIN_ORDER
} from "@/modules/veg";
import { addDaysDateKey, generateId, generateShortCode, getISTParts } from "@/lib/utils";
import { checkRateLimit, getRequestClientKey } from "@/lib/security/rate-limit";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getDB();
  const isStaff = hasRole(user, "admin") || hasRole(user, "delivery_partner");
  const orders = isStaff
    ? db.vegOrders
    : db.vegOrders.filter((o) => o.studentId === user.id);

  const unpaidCount = db.vegOrders.filter(
    (o) => o.studentId === user.id && o.status === "delivered" && !o.paid
  ).length;

  return NextResponse.json({ orders, unpaidCount, maxUnpaid: VEG_MAX_UNPAID_ORDERS });
}

export async function POST(req: Request) {
  const rl = checkRateLimit(getRequestClientKey(req, "veg_order"), 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to place a vegetable order." }, { status: 401 });

  const body: unknown = await req.json();
  const parsed = placeVegOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid order" }, { status: 400 });
  }

  // Enforce 9 pm IST cutoff (TC-07: 8:59 pm accepted, 9:01 pm refused)
  const effectiveNow =
    parsed.data.simulatedTimeIso && process.env.NODE_ENV !== "production"
      ? new Date(parsed.data.simulatedTimeIso)
      : new Date();
  if (!isBeforeVegCutoff(effectiveNow)) {
    return NextResponse.json(
      { error: "Orders close at 9:00 pm IST. Next round opens tomorrow morning." },
      { status: 400 }
    );
  }

  const db = getDB();

  // Section 5.3: Two unpaid orders block further ordering
  const unpaidDelivered = db.vegOrders.filter(
    (o) => o.studentId === user.id && o.status === "delivered" && !o.paid
  ).length;
  if (unpaidDelivered >= VEG_MAX_UNPAID_ORDERS) {
    return NextResponse.json(
      { error: "Ordering is paused because you have 2 unpaid delivered orders." },
      { status: 403 }
    );
  }

  const items = parsed.data.items.map((reqItem) => {
    const catalog = db.vegItems.find((v) => v.id === reqItem.vegItemId);
    if (!catalog || !catalog.available) {
      return null;
    }
    const lineTotal = Math.round(catalog.pricePerUnit * reqItem.quantity);
    return {
      vegItemId: catalog.id,
      name: catalog.name,
      nameBn: catalog.nameBn,
      unit: catalog.unit,
      quantity: reqItem.quantity,
      unitPrice: catalog.pricePerUnit,
      lineTotal
    };
  });

  if (items.some((x) => x === null)) {
    return NextResponse.json({ error: "One or more selected items are unavailable." }, { status: 400 });
  }

  const validItems = items.filter((x): x is NonNullable<typeof x> => x !== null);
  const subtotal = validItems.reduce((sum, i) => sum + i.lineTotal, 0);

  if (subtotal < VEG_MIN_ORDER) {
    return NextResponse.json(
      { error: `Minimum vegetable order is ₹${VEG_MIN_ORDER}. Current subtotal is ₹${subtotal}.` },
      { status: 400 }
    );
  }

  const { dateKey } = getISTParts(effectiveNow);
  const runDate = addDaysDateKey(dateKey, 1);

  const order = {
    id: generateId("ord"),
    studentId: user.id,
    studentName: user.fullName,
    messId: parsed.data.messId,
    runDate,
    status: "placed" as const,
    items: validItems,
    subtotal,
    deliveryFee: VEG_DELIVERY_FEE,
    total: subtotal + VEG_DELIVERY_FEE,
    paymentMethod: parsed.data.paymentMethod,
    paid: false,
    deliveryCode: generateShortCode(4),
    outOfStockPref: parsed.data.outOfStockPref,
    isStandingWeekly: parsed.data.isStandingWeekly,
    gateNote: parsed.data.gateNote ?? "Deliver at hostel/mess gate between 7–9 am",
    createdAt: new Date().toISOString()
  };

  db.vegOrders.unshift(order);
  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: "VEG_ORDER_PLACED",
    entityType: "veg_order",
    entityId: order.id,
    metadata: { subtotal, total: order.total, runDate }
  });
  saveDB(db);

  return NextResponse.json({ order }, { status: 201 });
}
