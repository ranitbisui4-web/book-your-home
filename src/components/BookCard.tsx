"use client";

import React from "react";
import Link from "next/link";
import { BookOpen, Star, MapPin, Gift, Layers } from "lucide-react";
import { CONDITION_LABELS, type BookCondition, type BookListingStatus } from "@/modules/books";
import { Badge } from "./ui/primitives";
import { formatINR, cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

export interface BookCardData {
  id: string;
  isbn: string;
  title: string;
  author: string;
  edition: string;
  mrp: number;
  course: string;
  semester: number;
  subject: string;
  sellerName: string;
  sellerRating: number;
  condition: BookCondition;
  askingPrice: number;
  isFree: boolean;
  isBundle: boolean;
  pickupSpot: string;
  status: BookListingStatus;
}

export function BookCard({ book }: { book: BookCardData }) {
  const { locale } = useI18n();
  const cond = CONDITION_LABELS[book.condition];
  const disabled = book.status === "sold" || book.status === "reserved";

  const statusBadge =
    book.status === "free" ? (
      <Badge tone="success">
        <Gift className="h-3 w-3" aria-hidden="true" />
        {locale === "bn" ? "বিনামূল্যে" : "Free for juniors"}
      </Badge>
    ) : book.status === "reserved" ? (
      <Badge tone="warning">{locale === "bn" ? "সংরক্ষিত" : "Reserved (48h)"}</Badge>
    ) : book.status === "sold" ? (
      <Badge tone="neutral">{locale === "bn" ? "বিক্রি হয়েছে" : "Sold"}</Badge>
    ) : (
      <Badge tone="primary">{locale === "bn" ? "বিক্রির জন্য" : "For sale"}</Badge>
    );

  return (
    <article
      className={cn(
        "relative flex min-w-0 flex-col gap-3 rounded-card border border-border bg-canvas p-4 transition duration-DEFAULT hover:border-primary/40",
        disabled && "opacity-80"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {statusBadge}
          {book.isBundle && (
            <Badge tone="dark">
              <Layers className="h-3 w-3" aria-hidden="true" />
              Bundle
            </Badge>
          )}
        </div>
        <span className="shrink-0 text-xs font-medium text-muted">Sem {book.semester}</span>
      </div>

      <div className="min-w-0">
        <Link
          href={`/books/${book.id}`}
          className="block truncate text-base font-semibold text-ink hover:text-primary after:absolute after:inset-0"
        >
          {book.title}
        </Link>
        <p className="mt-0.5 truncate text-sm text-muted">
          {book.author}
          {book.edition ? ` · ${book.edition}` : ""}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">
            {book.course} · {book.subject}
          </span>
        </p>
      </div>

      <div className="flex items-baseline justify-between gap-2 rounded-control bg-surface px-3 py-2">
        <div>
          <span className="block text-xs text-muted">
            Condition: <strong className="text-ink">{locale === "bn" ? cond.bn : cond.en}</strong>
          </span>
          <span className="text-xs text-muted line-through">MRP {formatINR(book.mrp)}</span>
        </div>
        <span className="text-lg font-bold tabular-nums text-primary">
          {book.isFree ? (locale === "bn" ? "ফ্রি" : "Free") : formatINR(book.askingPrice)}
        </span>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 text-xs text-muted">
        <span className="flex min-w-0 items-center gap-1 truncate">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">{book.pickupSpot}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1 font-medium text-ink">
          <Star className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden="true" />
          {book.sellerRating}
        </span>
      </div>
    </article>
  );
}
