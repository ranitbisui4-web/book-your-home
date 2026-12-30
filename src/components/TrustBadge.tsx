"use client";

import React from "react";
import { ShieldAlert, ShieldCheck, PhoneCall, UserCheck } from "lucide-react";
import { TRUST_LEVEL_META, type TrustLevel } from "@/modules/stays";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

// Audit-aligned TrustBadge: L0-L3, shows what was checked, who checked it and when
export function TrustBadge({
  level,
  expiresAt,
  checkedBy,
  checkedAt,
  showExplanation = false,
  className
}: {
  level: TrustLevel;
  expiresAt?: string | null;
  checkedBy?: string | null;
  checkedAt?: string | null;
  showExplanation?: boolean;
  className?: string;
}) {
  const { locale } = useI18n();
  const meta = TRUST_LEVEL_META[level];
  const isExpired = expiresAt ? new Date(expiresAt).getTime() < Date.now() : false;

  const icon =
    level === "L3" ? (
      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
    ) : level === "L2" ? (
      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
    ) : level === "L1" ? (
      <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
    ) : (
      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
    );

  const color = isExpired
    ? "bg-danger-soft text-danger border-danger/30"
    : level === "L3"
    ? "bg-success-soft text-success border-success/30"
    : level === "L2"
    ? "bg-primary-soft text-primary border-primary/30"
    : level === "L1"
    ? "bg-accent-soft text-warning border-warning/30"
    : "bg-canvas text-muted border-border";

  const label = locale === "bn" ? meta.labelBn : meta.labelEn;
  const description = locale === "bn" ? meta.descriptionBn : meta.descriptionEn;

  return (
    <div className={cn("inline-flex flex-col gap-1", className)}>
      <span
        className={cn(
          "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
          color
        )}
        title={description}
      >
        {icon}
        <span>
          {level} · {label}
          {isExpired ? (locale === "bn" ? " (মেয়াদোত্তীর্ণ)" : " (expired)") : ""}
        </span>
      </span>
      {showExplanation && (
        <p className="text-xs leading-relaxed text-muted">
          {description}
          {checkedBy && (
            <span className="block font-medium text-ink">
              Checked by {checkedBy}
              {checkedAt ? ` · ${new Date(checkedAt).toLocaleDateString()}` : ""}
            </span>
          )}
        </p>
      )}
    </div>
  );
}
