import React from "react";
import { getPublicStaysData } from "@/lib/store/queries";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const { stays, areas, sponsors } = getPublicStaysData();
  return <HomeClient initialStays={stays} areas={areas} sponsors={sponsors} />;
}
