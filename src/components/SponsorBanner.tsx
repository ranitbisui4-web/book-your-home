"use client";

import React from "react";
import Link from "next/link";
import { Megaphone, ExternalLink } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

export interface SponsorItem {
  id: string;
  title: string;
  description: string;
  category: string;
  ctaUrl: string;
  label: "Sponsored";
}

// Section 5.5: Clearly labelled "Sponsored". No pop-ups, no betting, loan or broker ads.
export function SponsorBanner({ sponsor }: { sponsor: SponsorItem }) {
  const { t } = useI18n();
  return (
    <aside
      aria-label="Sponsored local offer"
      className="flex flex-col justify-between gap-3 rounded-card border border-accent/60 bg-accent-soft/70 p-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-control bg-accent px-2 py-0.5 text-xs font-bold text-ink">
          <Megaphone className="h-3 w-3" aria-hidden="true" />
          {t.common.sponsored}
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">{sponsor.title}</p>
          <p className="text-xs text-muted">{sponsor.description}</p>
        </div>
      </div>
      <Link
        href={sponsor.ctaUrl}
        className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-control border border-border bg-surface px-3 text-xs font-semibold text-ink hover:bg-canvas"
      >
        Details
        <ExternalLink className="h-3 w-3" aria-hidden="true" />
      </Link>
    </aside>
  );
}
