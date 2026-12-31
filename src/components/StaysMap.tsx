"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MapPin, GraduationCap } from "lucide-react";
import type { StyleSpecification } from "maplibre-gl";
import type { ListingCardData } from "./ListingCard";
import { formatINR } from "@/lib/utils";

// Reliable street-level Kolkata map style (no API key required).
// Override via NEXT_PUBLIC_MAP_STYLE_URL for MapTiler, Protomaps, OpenFreeMap, etc.
const DEFAULT_RASTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    "carto-voyager": {
      type: "raster",
      tiles: [
        "https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
        "https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
        "https://c.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png"
      ],
      tileSize: 256,
      attribution: "&copy; OpenStreetMap contributors &copy; CARTO"
    }
  },
  layers: [
    {
      id: "carto-voyager-layer",
      type: "raster",
      source: "carto-voyager",
      minzoom: 0,
      maxzoom: 19
    }
  ]
};

interface MapProps {
  stays: Array<ListingCardData & { lat: number; lng: number }>;
  college: { name: string; lat: number; lng: number };
  className?: string;
}

export function StaysMap({ stays, college, className }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [activeStayId, setActiveStayId] = useState<string | null>(stays[0]?.id ?? null);

  useEffect(() => {
    if (!containerRef.current || mapFailed) return;
    let mapInstance: import("maplibre-gl").Map | null = null;
    let cancelled = false;
    let mapLoaded = false;

    void (async () => {
      try {
        const maplibregl = (await import("maplibre-gl")).default;
        await import("maplibre-gl/dist/maplibre-gl.css");
        if (cancelled || !containerRef.current) return;

        // Required for MapLibre GL v5 worker execution under Next.js 15 / Webpack bundling
        if (typeof maplibregl.setWorkerUrl === "function") {
          maplibregl.setWorkerUrl("/maplibre-gl-worker.js");
        }

        const envStyleUrl = process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim();
        const style: string | StyleSpecification = envStyleUrl || DEFAULT_RASTER_STYLE;

        mapInstance = new maplibregl.Map({
          container: containerRef.current,
          style,
          center: [college.lng, college.lat],
          zoom: 13.8,
          attributionControl: { compact: true }
        });

        mapInstance.addControl(
          new maplibregl.NavigationControl({ showCompass: false }),
          "top-right"
        );

        mapInstance.on("load", () => {
          mapLoaded = true;
        });

        mapInstance.on("error", () => {
          if (!mapLoaded && !cancelled) {
            setMapFailed(true);
          }
        });

        const collegeEl = document.createElement("div");
        collegeEl.className = "campusnest-pin campusnest-pin-college";
        collegeEl.textContent = "JU";
        collegeEl.setAttribute("aria-label", college.name);
        new maplibregl.Marker({ element: collegeEl })
          .setLngLat([college.lng, college.lat])
          .setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(`<strong>${college.name}</strong>`))
          .addTo(mapInstance);

        const bounds = new maplibregl.LngLatBounds();
        bounds.extend([college.lng, college.lat]);

        for (const stay of stays) {
          const el = document.createElement("button");
          el.type = "button";
          el.className = "campusnest-pin";
          const priceLabel = formatINR(stay.costBreakdown.totalMonthly);
          el.textContent = priceLabel;
          el.setAttribute("aria-label", `${stay.title}, ${priceLabel} per month`);
          el.addEventListener("click", () => setActiveStayId(stay.id));
          new maplibregl.Marker({ element: el })
            .setLngLat([stay.lng, stay.lat])
            .addTo(mapInstance);
          bounds.extend([stay.lng, stay.lat]);
        }

        if (stays.length > 0) {
          mapInstance.fitBounds(bounds, { padding: 56, maxZoom: 14.5, duration: 0 });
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
    <div className={`overflow-hidden rounded-card border border-border bg-canvas ${className ?? ""}`}>
      {!mapFailed ? (
        <div ref={containerRef} className="h-[360px] w-full bg-surface lg:h-[460px]" />
      ) : (
        <div className="relative h-[360px] w-full overflow-hidden bg-surface p-4 lg:h-[460px]">
          <div className="absolute inset-4 rounded-card border border-dashed border-border" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <span className="inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              {college.name}
            </span>
          </div>
          {stays.map((stay) => {
            const dx = (stay.lng - college.lng) * 2800;
            const dy = (college.lat - stay.lat) * 2800;
            const left = Math.min(86, Math.max(14, 50 + dx));
            const top = Math.min(84, Math.max(16, 50 + dy));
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
          <p className="absolute bottom-3 left-3 rounded-control border border-border bg-canvas px-2.5 py-1 text-[11px] text-muted">
            Interactive campus distance map (offline tile fallback)
          </p>
        </div>
      )}

      {activeStay && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-canvas p-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
              <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">{activeStay.title}</span>
            </p>
            <p className="text-xs text-muted">
              {activeStay.distanceKm} km from campus · {activeStay.trustLevel} ·{" "}
              <strong className="text-primary">{formatINR(activeStay.costBreakdown.totalMonthly)}/mo</strong>
            </p>
          </div>
          <Link
            href={`/stays/${activeStay.id}`}
            className="inline-flex min-h-[40px] shrink-0 items-center rounded-control bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
          >
            View stay
          </Link>
        </div>
      )}
    </div>
  );
}
