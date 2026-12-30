"use client";

import React from "react";
import { Clock, Lock, Truck, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import type { VegOrderStatus } from "@/modules/veg";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

// Section 4.6 OrderStatus: icon + word; changes announced via aria-live
export function OrderStatus({ status, className }: { status: VegOrderStatus; className?: string }) {
  const { locale } = useI18n();

  const meta: Record<
    VegOrderStatus,
    { labelEn: string; labelBn: string; cls: string; icon: React.ReactNode }
  > = {
    placed: {
      labelEn: "Placed",
      labelBn: "অর্ডার হয়েছে",
      cls: "bg-primary-soft text-primary border-primary/25",
      icon: <Clock className="h-3.5 w-3.5" aria-hidden="true" />
    },
    locked: {
      labelEn: "Locked (9 pm)",
      labelBn: "লক হয়েছে (রাত ৯টা)",
      cls: "bg-accent-soft text-warning border-warning/30",
      icon: <Lock className="h-3.5 w-3.5" aria-hidden="true" />
    },
    on_the_way: {
      labelEn: "On the way",
      labelBn: "রাস্তায় আছে",
      cls: "bg-accent text-ink border-accent",
      icon: <Truck className="h-3.5 w-3.5" aria-hidden="true" />
    },
    delivered: {
      labelEn: "Delivered",
      labelBn: "ডেলিভারি সম্পন্ন",
      cls: "bg-success-soft text-success border-success/30",
      icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
    },
    problem: {
      labelEn: "Problem reported",
      labelBn: "সমস্যা জানানো হয়েছে",
      cls: "bg-danger-soft text-danger border-danger/30",
      icon: <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
    },
    cancelled: {
      labelEn: "Cancelled",
      labelBn: "বাতিল",
      cls: "bg-canvas text-muted border-border",
      icon: <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
    }
  };

  const m = meta[status];
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
        m.cls,
        className
      )}
    >
      {m.icon}
      <span>{locale === "bn" ? m.labelBn : m.labelEn}</span>
    </span>
  );
}
