import { NextResponse } from "next/server";
import { getDB } from "@/lib/store/db";
import {
  getShortlistByTokenSupabase,
  getStayDetailSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { calculateTrueMonthlyCost } from "@/modules/stays";

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;

  if (isSupabaseStorageActive()) {
    const shortlist = await getShortlistByTokenSupabase(token);
    if (!shortlist) {
      return NextResponse.json({ error: "Shortlist link not found" }, { status: 404 });
    }
    const ids = (shortlist.listing_ids ?? []) as string[];
    const stays = [];
    for (const id of ids) {
      const detail = await getStayDetailSupabase(id, null);
      if (detail && !("error" in detail)) {
        stays.push(detail.stay);
      }
    }
    return NextResponse.json({ shortlist, stays });
  }

  const db = getDB();
  const shortlist = db.shortlists.find((s) => s.token === token);
  if (!shortlist) return NextResponse.json({ error: "Shortlist link not found" }, { status: 404 });

  const stays = db.stays
    .filter(
      (s) =>
        shortlist.listingIds.includes(s.id) &&
        (s.status === "live" || s.status === "unconfirmed")
    )
    .map((s) => ({
      ...s,
      costBreakdown: calculateTrueMonthlyCost({
        rentMonthly: s.rentMonthly,
        electricityMonthly: s.electricityMonthly,
        waterWifiMonthly: s.waterWifiMonthly,
        mealEstimateMonthly: s.mealEstimateMonthly,
        maintenanceMonthly: s.maintenanceMonthly,
        commuteMonthly: s.commuteMonthly,
        deposit: s.deposit,
        brokerFee: s.brokerFee
      }),
      safetyCheck: db.safetyChecks.find((c) => c.listingId === s.id) ?? null
    }));

  return NextResponse.json({ shortlist, stays });
}
