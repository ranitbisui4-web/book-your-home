"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Share2 } from "lucide-react";
import { TrustBadge } from "@/components/TrustBadge";
import { Button, Card } from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";
import type { CostBreakdown, TrustLevel } from "@/modules/stays";

interface CompareStay {
  id: string;
  title: string;
  distanceKm: number;
  propertyType: string;
  genderAllowed: string;
  trustLevel: TrustLevel;
  isBroker: boolean;
  noticeDays: number;
  costBreakdown: CostBreakdown;
}

function CompareContent() {
  const params = useSearchParams();
  const idsParam = params.get("ids") ?? "";
  const [stays, setStays] = useState<CompareStay[]>([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const ids = idsParam.split(",").filter(Boolean).slice(0, 4);
      const res = await fetch("/api/stays");
      if (res.ok) {
        const data = (await res.json()) as { stays: CompareStay[] };
        setStays(
          ids.length > 0 ? data.stays.filter((s) => ids.includes(s.id)) : data.stays.slice(0, 3)
        );
      }
    })();
  }, [idsParam]);

  const createShareLink = async () => {
    const res = await fetch("/api/shortlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Comparison for Parents",
        listingIds: stays.map((s) => s.id)
      })
    });
    if (res.ok) {
      const data = (await res.json()) as { shareUrl: string };
      setShareUrl(`${window.location.origin}${data.shareUrl}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/stays" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to stays
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-ink">Compare stays (true monthly cost)</h1>
        </div>
        <Button variant="secondary" onClick={() => void createShareLink()}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Share with parents
        </Button>
      </div>

      {shareUrl && (
        <div className="rounded-card border border-success/40 bg-success-soft p-3 text-sm text-success">
          Share this read-only link with parents:{" "}
          <Link href={shareUrl} className="font-semibold underline">
            {shareUrl}
          </Link>
        </div>
      )}

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-border bg-canvas">
            <tr>
              <th className="p-4 text-left font-semibold text-muted">Factor</th>
              {stays.map((s) => (
                <th key={s.id} className="p-4 text-left">
                  <Link href={`/stays/${s.id}`} className="font-bold text-primary hover:underline">
                    {s.title}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr>
              <td className="p-4 text-muted">Trust badge</td>
              {stays.map((s) => (
                <td key={s.id} className="p-4"><TrustBadge level={s.trustLevel} /></td>
              ))}
            </tr>
            <tr>
              <td className="p-4 text-muted">Distance from campus</td>
              {stays.map((s) => (
                <td key={s.id} className="p-4 font-medium">{s.distanceKm} km</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 text-muted">Base rent</td>
              {stays.map((s) => (
                <td key={s.id} className="p-4 tabular-nums">{formatINR(s.costBreakdown.rentMonthly)}</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 text-muted">Electricity + Wi-Fi + Meals</td>
              {stays.map((s) => (
                <td key={s.id} className="p-4 tabular-nums">
                  {formatINR(
                    s.costBreakdown.electricityMonthly +
                      s.costBreakdown.waterWifiMonthly +
                      s.costBreakdown.mealEstimateMonthly
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 text-muted">Commute to college</td>
              {stays.map((s) => (
                <td key={s.id} className="p-4 tabular-nums">{formatINR(s.costBreakdown.commuteMonthly)}</td>
              ))}
            </tr>
            <tr className="bg-primary-soft/60 font-bold">
              <td className="p-4 text-ink">True monthly cost</td>
              {stays.map((s) => (
                <td key={s.id} className="p-4 text-lg tabular-nums text-primary">
                  {formatINR(s.costBreakdown.totalMonthly)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 text-muted">Deposit</td>
              {stays.map((s) => (
                <td key={s.id} className="p-4 tabular-nums">{formatINR(s.costBreakdown.deposit)}</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 text-muted">Broker fee</td>
              {stays.map((s) => (
                <td key={s.id} className="p-4 tabular-nums">
                  {s.isBroker ? formatINR(s.costBreakdown.brokerFee) : "None (direct owner)"}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 text-muted">Notice period</td>
              {stays.map((s) => (
                <td key={s.id} className="p-4">{s.noticeDays} days</td>
              ))}
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted">Loading comparison...</p>}>
      <CompareContent />
    </Suspense>
  );
}
