import { NextResponse } from "next/server";
import { getDB } from "@/lib/store/db";
import { calculateTrueMonthlyCost } from "@/modules/stays";

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const db = getDB();
  const shortlist = db.shortlists.find((s) => s.token === token);
  if (!shortlist) return NextResponse.json({ error: "Shortlist link not found" }, { status: 404 });

  const stays = db.stays
    .filter((s) => shortlist.listingIds.includes(s.id))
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
