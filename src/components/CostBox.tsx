"use client";

import React from "react";
import type { CostBreakdown } from "@/modules/stays";
import { formatINR, cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

// Section 4.6 CostBox: summary & breakdown variants, table layout with labelled total
export function CostBox({
  cost,
  variant = "summary",
  isBroker = false,
  className
}: {
  cost: CostBreakdown;
  variant?: "summary" | "breakdown";
  isBroker?: boolean;
  className?: string;
}) {
  const { t, locale } = useI18n();

  if (variant === "summary") {
    return (
      <div className={cn("rounded-control bg-primary-soft px-3 py-2", className)}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-muted">{t.stays.trueMonthlyCost}</span>
          <span className="text-lg font-bold text-primary">
            {formatINR(cost.totalMonthly)}
            <span className="text-xs font-normal text-muted">{t.common.monthly}</span>
          </span>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
          <span>
            {locale === "bn" ? "ভাড়া" : "Rent"} {formatINR(cost.rentMonthly)}
          </span>
          <span>
            {t.common.deposit} {formatINR(cost.deposit)}
          </span>
          {isBroker && cost.brokerFee > 0 && (
            <span className="font-semibold text-warning">
              {t.common.brokerFee} {formatINR(cost.brokerFee)}
            </span>
          )}
        </div>
      </div>
    );
  }

  const rows: Array<{ label: string; value: number }> = [
    { label: locale === "bn" ? "মাসিক ভাড়া" : "Monthly rent", value: cost.rentMonthly },
    { label: locale === "bn" ? "বিদ্যুৎ (আনুমানিক)" : "Electricity (est.)", value: cost.electricityMonthly },
    { label: locale === "bn" ? "জল ও ওয়াই-ফাই" : "Water & Wi-Fi", value: cost.waterWifiMonthly },
    { label: locale === "bn" ? "খাবার (আনুমানিক)" : "Meals (est.)", value: cost.mealEstimateMonthly },
    { label: locale === "bn" ? "রক্ষণাবেক্ষণ" : "Maintenance", value: cost.maintenanceMonthly },
    { label: locale === "bn" ? "কলেজ যাতায়াত" : "Commute to college", value: cost.commuteMonthly }
  ];

  return (
    <div className={cn("overflow-hidden rounded-card border border-border bg-surface", className)}>
      <div className="border-b border-border bg-canvas px-4 py-2.5">
        <h3 className="text-sm font-semibold text-ink">{t.stays.trueMonthlyCost}</h3>
      </div>
      <table className="w-full text-sm">
        <tbody className="divide-y divide-border/70">
          {rows.map((row) => (
            <tr key={row.label}>
              <td className="px-4 py-2 text-muted">{row.label}</td>
              <td className="px-4 py-2 text-right font-medium tabular-nums text-ink">
                {formatINR(row.value)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 border-border bg-primary-soft/60">
          <tr>
            <th scope="row" className="px-4 py-3 text-left font-semibold text-ink">
              {locale === "bn" ? "মোট মাসিক খরচ" : "Total true monthly cost"}
            </th>
            <td className="px-4 py-3 text-right text-lg font-bold tabular-nums text-primary">
              {formatINR(cost.totalMonthly)}
            </td>
          </tr>
          <tr className="border-t border-border bg-surface">
            <td className="px-4 py-2 text-xs text-muted">
              {locale === "bn"
                ? `প্রথম মাসে প্রয়োজন (অগ্রিম + ভাড়া${isBroker ? " + ব্রোকার ফি" : ""})`
                : `One-time move-in (deposit + 1st month${isBroker ? " + broker fee" : ""})`}
            </td>
            <td className="px-4 py-2 text-right text-sm font-semibold tabular-nums text-ink">
              {formatINR(cost.moveInTotal)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
