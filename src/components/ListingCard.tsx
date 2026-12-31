"use client";

import React from "react";
import Link from "next/link";
import { MapPin, BedDouble, Heart, CheckSquare, Square, Utensils } from "lucide-react";
import type { CostBreakdown, StayListingStatus, TrustLevel } from "@/modules/stays";
import { TrustBadge } from "./TrustBadge";
import { Badge } from "./ui/primitives";
import { SafeImage } from "./SafeImage";
import { useI18n } from "@/lib/i18n/context";
import { cn, formatINR } from "@/lib/utils";

export interface ListingCardData {
  id: string;
  title: string;
  titleBn: string;
  propertyType: string;
  genderAllowed: string;
  address: string;
  distanceKm: number;
  isBroker: boolean;
  brokerFee: number;
  roomLabel: string;
  capacity?: number;
  vacantBedsCount: number;
  photos: string[];
  status: StayListingStatus;
  trustLevel: TrustLevel;
  trustExpiresAt: string | null;
  costBreakdown: CostBreakdown;
  areaName?: string;
  safetyCheck?: { verifierName: string; checkedAt: string } | null;
}

export function ListingCard({
  stay,
  variant = "full",
  selectedForCompare = false,
  onToggleCompare,
  isSaved = false,
  onToggleSave
}: {
  stay: ListingCardData;
  variant?: "compact" | "full";
  selectedForCompare?: boolean;
  onToggleCompare?: (id: string) => void;
  isSaved?: boolean;
  onToggleSave?: (id: string) => void;
}) {
  const { locale } = useI18n();
  const displayTitle = locale === "bn" && stay.titleBn ? stay.titleBn : stay.title;
  const isUnconfirmed = stay.status === "unconfirmed";
  const foodIncluded = stay.costBreakdown.mealEstimateMonthly > 0;
  const sharingLabel =
    stay.capacity === 1
      ? "Single"
      : stay.capacity === 2
      ? "Double"
      : stay.capacity && stay.capacity >= 3
      ? `${stay.capacity}-sharing`
      : stay.roomLabel;

  return (
    <article
      className={cn(
        "group relative flex min-w-0 flex-col overflow-hidden rounded-card border border-border bg-canvas transition duration-DEFAULT hover:border-primary/40",
        isUnconfirmed && "border-warning/35"
      )}
    >
      <div className={cn("relative w-full overflow-hidden bg-surface", variant === "compact" ? "aspect-[16/9]" : "aspect-[16/10]")}>
        <SafeImage
          src={stay.photos[0]}
          alt={`${stay.title} room photograph`}
          className="transition duration-slow group-hover:scale-[1.02]"
        />

        {onToggleSave && (
          <button
            type="button"
            aria-label={isSaved ? `Remove ${stay.title} from saved` : `Save ${stay.title}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleSave(stay.id);
            }}
            className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border/80 bg-canvas/95 text-ink transition hover:bg-canvas"
          >
            <Heart
              className={cn("h-4 w-4", isSaved ? "fill-primary text-primary" : "text-ink")}
              aria-hidden="true"
            />
          </button>
        )}

        {stay.isBroker && (
          <span className="absolute bottom-2.5 left-2.5 rounded-control bg-ink px-2 py-0.5 text-[11px] font-medium text-white">
            {locale === "bn" ? "ব্রোকার ফি প্রযোজ্য" : `Broker · ${formatINR(stay.brokerFee)}`}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/stays/${stay.id}`}
              className="block truncate text-base font-semibold text-ink transition hover:text-primary after:absolute after:inset-0 after:z-0"
            >
              {displayTitle}
            </Link>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">
                {stay.distanceKm} km from campus · {stay.areaName || stay.address}
              </span>
            </p>
          </div>
          <Badge tone="neutral" className="shrink-0 capitalize">
            {stay.propertyType}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <BedDouble className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {sharingLabel} · {stay.vacantBedsCount} vacant
          </span>
          <span className="capitalize">
            {stay.genderAllowed === "any" ? "Co-ed" : stay.genderAllowed}
          </span>
          <span className="inline-flex items-center gap-1">
            <Utensils className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {foodIncluded ? "Food est. incl." : "Food excl."}
          </span>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div>
            <p className="text-lg font-bold tabular-nums text-primary">
              {formatINR(stay.costBreakdown.totalMonthly)}
              <span className="text-xs font-normal text-muted">/month</span>
            </p>
            <p className="text-[11px] text-muted">
              True cost (rent {formatINR(stay.costBreakdown.rentMonthly)})
            </p>
          </div>
          <TrustBadge level={stay.trustLevel} expiresAt={stay.trustExpiresAt} />
        </div>

        {(isUnconfirmed || onToggleCompare) && (
          <div className="relative z-10 flex items-center justify-between gap-2 pt-1 text-xs">
            {onToggleCompare ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  onToggleCompare(stay.id);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-ink hover:text-primary"
              >
                {selectedForCompare ? (
                  <CheckSquare className="h-4 w-4 text-primary" aria-hidden="true" />
                ) : (
                  <Square className="h-4 w-4 text-muted" aria-hidden="true" />
                )}
                {selectedForCompare ? "Comparing" : "Compare"}
              </button>
            ) : (
              <span />
            )}
            {isUnconfirmed && (
              <span className="font-medium text-warning">Vacancy unconfirmed</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
