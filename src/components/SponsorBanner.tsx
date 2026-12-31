"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

export interface SponsorItem {
  id: string;
  title: string;
  description: string;
  category: string;
  ctaUrl: string;
  label: "Sponsored";
}

export function SponsorBanner({ sponsor }: { sponsor: SponsorItem }) {
  const { t } = useI18n();
  return (
    <aside
      aria-label="Sponsored local offer"
      className="flex flex-col justify-between gap-3 rounded-card border border-border bg-surface p-4 sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
        <span className="w-fit shrink-0 rounded-control border border-border bg-canvas px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
          {t.common.sponsored}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{sponsor.title}</p>
          <p className="text-xs text-muted">{sponsor.description}</p>
        </div>
      </div>
      <Link
        href={sponsor.ctaUrl}
        className="inline-flex min-h-[40px] w-fit shrink-0 items-center gap-1 rounded-control border border-border bg-canvas px-3 text-xs font-medium text-ink transition hover:bg-primary hover:text-white"
      >
        Details
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </aside>
  );
}
