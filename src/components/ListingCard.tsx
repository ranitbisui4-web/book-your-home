"use client";

import React from "react";
import Link from "next/link";
import {
  MapPin,
  BedDouble,
  AlertCircle,
  CheckSquare,
  Square,
  Heart,
  Utensils
} from "lucide-react";
import type { CostBreakdown, StayListingStatus, TrustLevel } from "@/modules/stays";
import { TrustBadge } from "./TrustBadge";
import { CostBox } from "./CostBox";
import { Badge } from "./ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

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
        "group relative flex flex-col overflow-hidden rounded-card border border-border bg-surface shadow-[0_1px_3px_rgba(18,61,43,0.05)] transition duration-DEFAULT hover:border-primary/45 hover:shadow-md",
        isUnconfirmed && "border-warning/40 bg-warning-soft/15"
      )}
    >
      <div className={cn("relative overflow-hidden bg-canvas", variant === "compact" ? "h-40" : "h-48")}>
        {stay.photos[0] ? (
          <img
            src={stay.photos[0]}
            alt={`${stay.title} room photo`}
            loading="lazy"
            className="h-full w-full object-cover transition duration-slow group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted">
            Property photograph
          </div>
        )}
        <div className="absolute left-3 top-3 flex max-w-[82%] flex-wrap gap-1.5">
          <TrustBadge level={stay.trustLevel} expiresAt={stay.trustExpiresAt} />
          {isUnconfirmed && (
            <Badge tone="warning">
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
              {locale === "bn" ? "অনিশ্চিত" : "Unconfirmed"}
            </Badge>
          )}
        </div>
        {onToggleSave && (
          <button
            type="button"
            aria-label={isSaved ? `Remove ${stay.title} from saved` : `Save ${stay.title}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleSave(stay.id);
            }}
            className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-surface/92 text-ink shadow-sm backdrop-blur transition hover:scale-105"
          >
            <Heart
              className={cn("h-4 w-4", isSaved ? "fill-danger text-danger" : "text-muted")}
              aria-hidden="true"
            />
          </button>
        )}
        {stay.isBroker && (
          <span className="absolute bottom-2 right-2 rounded-control bg-accent px-2 py-0.5 text-xs font-semibold text-ink shadow-sm">
            {locale === "bn" ? "ব্রোকার" : "Broker disclosed"}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/stays/${stay.id}`}
              className="text-base font-bold text-ink transition hover:text-primary after:absolute after:inset-0 after:z-0"
            >
              {displayTitle}
            </Link>
            <Badge tone="neutral" className="shrink-0 capitalize">
              {stay.propertyType}
            </Badge>
          </div>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">
              {stay.distanceKm} km from campus · {stay.areaName || stay.address}
            </span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2 py-0.5 font-medium text-ink">
              <BedDouble className="h-3 w-3 text-primary" aria-hidden="true" />
              {sharingLabel} · {stay.vacantBedsCount} vacant
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2 py-0.5 font-medium capitalize text-ink">
              {stay.genderAllowed === "any" ? "Co-ed" : stay.genderAllowed}
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
                foodIncluded ? "bg-success-soft text-success" : "bg-canvas text-muted"
              )}
            >
              <Utensils className="h-3 w-3" aria-hidden="true" />
              {foodIncluded ? "Food est. incl." : "Food excluded"}
            </span>
          </div>
          {stay.safetyCheck && (
            <p className="mt-1.5 text-[11px] text-success">
              Visual check by {stay.safetyCheck.verifierName} ·{" "}
              {new Date(stay.safetyCheck.checkedAt).toLocaleDateString()}
            </p>
          )}
        </div>

        <CostBox cost={stay.costBreakdown} variant="summary" isBroker={stay.isBroker} />

        {onToggleCompare && (
          <div className="relative z-10 mt-auto flex items-center justify-between border-t border-border pt-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onToggleCompare(stay.id);
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              {selectedForCompare ? (
                <CheckSquare className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Square className="h-4 w-4" aria-hidden="true" />
              )}
              {selectedForCompare
                ? locale === "bn"
                  ? "তুলনায় যুক্ত"
                  : "Added to compare"
                : locale === "bn"
                ? "তুলনা করুন"
                : "Compare"}
            </button>
            <span className="text-[11px] font-medium text-muted">
              {locale === "bn" ? "টাকা দেওয়ার আগে ঘর দেখুন" : "See room before paying"}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}
