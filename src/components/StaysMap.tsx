"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MapPin, GraduationCap } from "lucide-react";
import type { ListingCardData } from "./ListingCard";
import { formatINR } from "@/lib/utils";

interface MapProps {
  stays: Array<ListingCardData & { lat: number; lng: number }>;
  college: { name: string; lat: number; lng: number };
}

export function StaysMap({ stays, college }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [activeStayId, setActiveStayId] = useState<string | null>(stays[0]?.id ?? null);

  useEffect(() => {
    if (!containerRef.current || mapFailed) return;
    let mapInstance: import("maplibre-gl").Map | null = null;
    let cancelled = false;

    void (async () => {
      try {
        const maplibregl = (await import("maplibre-gl")).default;
        await import("maplibre-gl/dist/maplibre-gl.css");
        if (cancelled || !containerRef.current) return;

        mapInstance = new maplibregl.Map({
          container: containerRef.current,
          style:
            process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
            "https://demotiles.maplibre.org/style.json",
          center: [college.lng, college.lat],
          zoom: 13.5
        });

        mapInstance.on("error", () => {
          setMapFailed(true);
        });

        // College marker
        const collegeEl = document.createElement("div");
        collegeEl.className = "campusnest-pin campusnest-pin-college";
        collegeEl.textContent = "JU";
        new maplibregl.Marker({ element: collegeEl })
          .setLngLat([college.lng, college.lat])
          .setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(`<strong>${college.name}</strong>`))
          .addTo(mapInstance);

        for (const stay of stays) {
          const el = document.createElement("button");
          el.type = "button";
          el.className = "campusnest-pin";
          el.textContent = formatINR(stay.costBreakdown.totalMonthly);
          el.addEventListener("click", () => setActiveStayId(stay.id));
          new maplibregl.Marker({ element: el })
            .setLngLat([stay.lng, stay.lat])
            .addTo(mapInstance);
        }
      } catch {
        setMapFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      mapInstance?.remove();
    };
  }, [stays, college, mapFailed]);

  const activeStay = stays.find((s) => s.id === activeStayId) ?? stays[0] ?? null;

  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface">
      {!mapFailed ? (
        <div ref={containerRef} className="h-[380px] w-full bg-canvas" />
      ) : (
        <div className="relative h-[380px] w-full overflow-hidden bg-gradient-to-br from-[#e7f0ec] via-[#f1f4f0] to-[#e6ede9] p-4">
          <div className="absolute inset-4 rounded-card border border-dashed border-primary/25" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-bold text-ink shadow">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              {college.name}
            </span>
          </div>
          {stays.map((stay) => {
            const dx = (stay.lng - college.lng) * 2800;
            const dy = (college.lat - stay.lat) * 2800;
            const left = Math.min(88, Math.max(12, 50 + dx));
            const top = Math.min(85, Math.max(15, 50 + dy));
            return (
              <button
                key={stay.id}
                type="button"
                onClick={() => setActiveStayId(stay.id)}
                style={{ left: `${left}%`, top: `${top}%` }}
                className="campusnest-pin absolute -translate-x-1/2 -translate-y-1/2"
              >
                {formatINR(stay.costBreakdown.totalMonthly)}
              </button>
            );
          })}
          <p className="absolute bottom-3 left-3 rounded-control bg-surface/90 px-2.5 py-1 text-[11px] text-muted">
            Interactive campus distance map (offline tile fallback)
          </p>
        </div>
      )}

      {activeStay && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface p-4">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
              {activeStay.title}
            </p>
            <p className="text-xs text-muted">
              {activeStay.distanceKm} km from campus · {activeStay.trustLevel} · True cost{" "}
              <strong className="text-primary">{formatINR(activeStay.costBreakdown.totalMonthly)}/mo</strong>
            </p>
          </div>
          <Link
            href={`/stays/${activeStay.id}`}
            className="inline-flex min-h-[40px] items-center rounded-control bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
          >
            View stay
          </Link>
        </div>
      )}
    </div>
  );
}
