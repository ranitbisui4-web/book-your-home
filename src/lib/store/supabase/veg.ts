import {
  getServerAdminSupabase,
  getUserScopedSupabase,
  mapPostgresErrorToHttp,
  resolveEntityUuid
} from "./utils";

export async function getVegCatalogSupabase() {
  const client = (await getUserScopedSupabase()) ?? getServerAdminSupabase();
  if (!client) return null;

  const { data: latestDateRow } = await client
    .from("daily_prices")
    .select("price_date")
    .order("price_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  const priceDate = (latestDateRow?.price_date as string | undefined) ?? new Date().toISOString().slice(0, 10);
  const [{ data: items }, { data: prices }] = await Promise.all([
    client.from("veg_items").select("*").eq("active", true),
    client.from("daily_prices").select("*").eq("price_date", priceDate)
  ]);

  const priceMap = new Map((prices ?? []).map((p) => [p.veg_item_id as string, p]));
  return {
    priceDate,
    items: (items ?? []).map((v) => {
      const p = priceMap.get(v.id as string);
      return {
        id: (v.legacy_id as string | null) ?? (v.id as string),
        name: v.name as string,
        nameBn: v.name_bn as string,
        unit: v.unit as string,
        category: v.category as string,
        pricePerUnit: Number(p?.price_per_unit ?? 0),
        available: Boolean(p?.available ?? false)
      };
    })
  };
}

export async function confirmVegDeliveryAtomicSupabase(params: {
  orderIdOrLegacy: string;
  deliveryCode: string;
  markPaid: boolean;
  partnerId: string;
}) {
  const admin = getServerAdminSupabase();
  if (!admin) return { error: "Supabase unavailable", status: 503 };
  const orderId = await resolveEntityUuid(admin, "veg_orders", params.orderIdOrLegacy);
  if (!orderId) return { error: "Order not found", status: 404 };

  const { data, error } = await admin.rpc("confirm_veg_delivery_atomic", {
    p_order_id: orderId,
    p_code: params.deliveryCode,
    p_mark_paid: params.markPaid,
    p_partner_id: params.partnerId
  });
  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return data as { order: unknown; linked_expense_id: string | null };
}
