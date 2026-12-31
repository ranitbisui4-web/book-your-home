import React from "react";
import { notFound } from "next/navigation";
import { getStayDetailData } from "@/lib/store/queries";
import { StayDetailClient } from "@/components/StayDetailClient";

export const dynamic = "force-dynamic";

export default async function StayDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = getStayDetailData(id);
  if (!data) notFound();

  return (
    <StayDetailClient
      stay={data.stay}
      heldBedIds={data.heldBedIds}
      reviews={data.reviews}
    />
  );
}
