"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, MapPin } from "lucide-react";
import { TrustBadge } from "@/components/TrustBadge";
import { CostBox } from "@/components/CostBox";
import { Card } from "@/components/ui/primitives";
import type { CostBreakdown, TrustLevel } from "@/modules/stays";

interface SharedData {
  shortlist: { title: string; studentName: string; createdAt: string };
  stays: Array<{
    id: string;
    title: string;
    address: string;
    distanceKm: number;
    trustLevel: TrustLevel;
    isBroker: boolean;
    costBreakdown: CostBreakdown;
    safetyCheck: { disclaimer: string; notes: string } | null;
  }>;
}

export default function ShortlistSharePage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<SharedData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      const res = await fetch(`/api/shortlists/${token}`);
      if (res.ok) {
        setData((await res.json()) as SharedData);
      } else {
        setError("This shortlist link could not be found.");
      }
    })();
  }, [token]);

  if (error) return <Card className="py-12 text-center text-sm text-danger">{error}</Card>;
  if (!data) return <p className="py-12 text-center text-sm text-muted">Loading shortlist...</p>;

  return (
    <div className="space-y-6">
      <div className="rounded-card border border-primary/25 bg-primary-soft p-5">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Read-only shortlist shared with parents · CampusNest
        </p>
        <h1 className="mt-1 text-2xl font-bold text-ink">{data.shortlist.title}</h1>
        <p className="text-sm text-muted">Shared by {data.shortlist.studentName}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {data.stays.map((stay) => (
          <Card key={stay.id} className="space-y-4">
            <div className="space-y-1.5">
              <TrustBadge level={stay.trustLevel} showExplanation />
              <Link href={`/stays/${stay.id}`} className="block text-lg font-bold text-ink hover:text-primary">
                {stay.title}
              </Link>
              <p className="flex items-center gap-1 text-xs text-muted">
                <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {stay.address} · {stay.distanceKm} km from campus
              </p>
            </div>
            <CostBox cost={stay.costBreakdown} variant="breakdown" isBroker={stay.isBroker} />
            {stay.safetyCheck && (
              <p className="rounded-control bg-warning-soft px-3 py-2 text-xs text-warning">
                {stay.safetyCheck.disclaimer}
              </p>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
