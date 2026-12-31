"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MapPin, ShieldAlert, Star, CheckCircle2 } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { CONDITION_LABELS, type BookCondition, type BookListingStatus } from "@/modules/books";
import { formatINR } from "@/lib/utils";
import { useAuth } from "@/lib/auth/context";

interface BookDetail {
  id: string;
  isbn: string;
  title: string;
  author: string;
  edition: string;
  mrp: number;
  course: string;
  semester: number;
  subject: string;
  sellerId: string;
  sellerName: string;
  sellerRating: number;
  condition: BookCondition;
  askingPrice: number;
  isFree: boolean;
  isBundle: boolean;
  bundleNote: string;
  pickupSpot: string;
  status: BookListingStatus;
  reservedByName: string | null;
  reservationExpiresAt: string | null;
}

export default function BookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [book, setBook] = useState<BookDetail | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await fetch(`/api/books/${id}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { book: BookDetail };
      setBook(data.book);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleReserve = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await fetch(`/api/books/${id}/requests`, { method: "POST" });
    const out = (await res.json()) as { error?: string; book?: BookDetail };
    if (res.ok && out.book) {
      setBook(out.book);
      setFeedback({
        ok: true,
        text: "Reserved for 48 hours! Meet in public on campus, check the book, then pay directly."
      });
    } else {
      setFeedback({ ok: false, text: out.error ?? "Could not reserve book." });
    }
    setBusy(false);
  };

  const handleSellerAction = async (action: "mark_sold" | "release" | "renew") => {
    setBusy(true);
    const res = await fetch(`/api/books/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action })
    });
    if (res.ok) {
      await load();
      setFeedback({ ok: true, text: `Updated: ${action.replace("_", " ")}.` });
    }
    setBusy(false);
  };

  if (!book) return <p className="py-12 text-center text-sm text-muted">Loading book...</p>;

  const isSeller = user?.id === book.sellerId;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/books" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to book exchange
      </Link>

      {feedback && (
        <div
          className={`rounded-card border p-3 text-sm font-medium ${
            feedback.ok
              ? "border-success/30 bg-success-soft text-success"
              : "border-danger/30 bg-danger-soft text-danger"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <Card className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <Badge tone={book.status === "reserved" ? "warning" : book.status === "sold" ? "neutral" : "success"}>
              {book.status.replace("_", " ").toUpperCase()}
            </Badge>
            <Badge tone="neutral">{book.course} · Sem {book.semester}</Badge>
          </div>
          {book.isbn && <span className="text-xs text-muted">ISBN: {book.isbn}</span>}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-ink">{book.title}</h1>
          <p className="mt-1 text-base text-muted">
            {book.author} {book.edition ? `· ${book.edition}` : ""}
          </p>
        </div>

        <div className="grid gap-3 rounded-card border border-border bg-canvas p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted">Price</p>
            <p className="text-2xl font-bold text-primary">
              {book.isFree ? "Free" : formatINR(book.askingPrice)}
            </p>
            <p className="text-xs text-muted line-through">MRP {formatINR(book.mrp)}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Condition</p>
            <p className="text-sm font-semibold text-ink">{CONDITION_LABELS[book.condition].en}</p>
            <p className="text-xs text-muted">Guide: {CONDITION_LABELS[book.condition].pct} of MRP</p>
          </div>
          <div>
            <p className="text-xs text-muted">Seller</p>
            <p className="text-sm font-semibold text-ink">{book.sellerName}</p>
            <p className="inline-flex items-center gap-1 text-xs text-muted">
              <Star className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden="true" />
              {book.sellerRating}
            </p>
          </div>
        </div>

        {book.bundleNote && <p className="text-sm text-ink">{book.bundleNote}</p>}

        <p className="flex items-center gap-2 text-sm text-ink">
          <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
          Public campus handover spot: <strong>{book.pickupSpot}</strong>
        </p>

        <div className="flex items-start gap-2 rounded-control border border-border bg-surface p-3 text-xs text-ink">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>No advance payment.</strong> Meet in public on campus, inspect the original printed book, then pay by cash or UPI. One accepted buyer per book (48-hour hold).
          </p>
        </div>

        {book.status === "reserved" && (
          <div className="flex items-center gap-2 rounded-control border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Reserved {book.reservedByName ? `by ${book.reservedByName}` : ""} for 48 hours.
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          {!isSeller && (
            <Button
              disabled={book.status === "reserved" || book.status === "sold"}
              loading={busy}
              onClick={() => void handleReserve()}
            >
              {book.status === "reserved"
                ? "Already reserved (48h)"
                : book.status === "sold"
                ? "Sold"
                : "Reserve book (48h hold)"}
            </Button>
          )}
          {isSeller && (
            <>
              <Button variant="secondary" loading={busy} onClick={() => void handleSellerAction("mark_sold")}>
                Mark sold
              </Button>
              <Button variant="secondary" loading={busy} onClick={() => void handleSellerAction("release")}>
                Release reservation
              </Button>
              <Button variant="ghost" loading={busy} onClick={() => void handleSellerAction("renew")}>
                Renew 60 days
              </Button>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
