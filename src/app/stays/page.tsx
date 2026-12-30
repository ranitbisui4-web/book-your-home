import React, { Suspense } from "react";
import { getPublicStaysData } from "@/lib/store/queries";
import { StaysExplorer } from "@/components/StaysExplorer";

export const dynamic = "force-dynamic";

export default function StaysPage() {
  const { stays, areas, college, sponsors } = getPublicStaysData();
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-card bg-surface" />}>
      <StaysExplorer
        initialStays={stays}
        initialAreas={areas}
        initialCollege={college}
        initialSponsors={sponsors}
      />
    </Suspense>
  );
}
