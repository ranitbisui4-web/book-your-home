import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  getVegCatalogSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { publishPriceSchema } from "@/modules/veg";

export async function GET() {
  const rules = {
    minOrder: 150,
    deliveryFee: 10,
    cutoff: "21:00 IST",
    deliveryWindow: "7:00 am – 9:00 am",
    priceAlertThresholdPct: 15,
    fssaiStatus: "Central licence required before production orders open"
  };

  if (isSupabaseStorageActive()) {
    const catalog = await getVegCatalogSupabase();
    if (catalog) {
      return NextResponse.json({ ...catalog, rules });
    }
  }

  const db = getDB();
  return NextResponse.json({
    priceDate: db.vegPriceDate,
    items: db.vegItems,
    rules
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!hasRole(user, "admin")) {
    return NextResponse.json({ error: "Only admins can publish daily vegetable prices." }, { status: 403 });
  }
  const body: unknown = await req.json();
  const parsed = publishPriceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid price board data" }, { status: 400 });
  }

  const db = getDB();
  db.vegPriceDate = parsed.data.priceDate;
  for (const p of parsed.data.prices) {
    const item = db.vegItems.find((v) => v.id === p.vegItemId);
    if (item) {
      item.pricePerUnit = p.pricePerUnit;
      item.available = p.available;
    }
  }
  appendAuditLog(db, {
    actorId: user!.id,
    actorName: user!.fullName,
    action: "VEG_PRICES_PUBLISHED",
    entityType: "daily_prices",
    entityId: parsed.data.priceDate,
    metadata: { count: parsed.data.prices.length }
  });
  saveDB(db);
  return NextResponse.json({ priceDate: db.vegPriceDate, items: db.vegItems });
}
