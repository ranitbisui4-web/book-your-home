"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  MapPin,
  BedDouble,
  CheckCircle2,
  XCircle,
  Flag,
  Phone,
  AlertTriangle,
  Star,
  User
} from "lucide-react";
import { TrustBadge } from "@/components/TrustBadge";
import { CostBox } from "@/components/CostBox";
import { SafeImage } from "@/components/SafeImage";
import { Badge, Button, Card, FormField, Textarea, Input } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/auth/context";
import type { CostBreakdown, StayListingStatus, TrustLevel } from "@/modules/stays";
import { formatINR } from "@/lib/utils";

export interface StayDetailView {
  id: string;
  ownerName: string;
  ownerPhone: string;
  title: string;
  titleBn: string;
  propertyType: string;
  genderAllowed: string;
  address: string;
  distanceKm: number;
  isBroker: boolean;
  brokerFee: number;
  roomLabel: string;
  beds: Array<{ id: string; label: string; isOccupied: boolean }>;
  noticeDays: number;
  rules: string[];
  amenities: string[];
  photos: string[];
  status: StayListingStatus;
  trustLevel: TrustLevel;
  trustExpiresAt: string | null;
  costBreakdown: CostBreakdown;
  safetyCheck: {
    exitClear: boolean;
    electricalSafeVisual: boolean;
    lightingAdequate: boolean;
    waterCleanVisual: boolean;
    lockableDoors: boolean;
    notes: string;
    disclaimer: string;
    verifierName: string;
    checkedAt: string;
  } | null;
}

export function StayDetailClient({
  stay,
  heldBedIds,
  reviews
}: {
  stay: StayDetailView;
  heldBedIds: string[];
  reviews: Array<{ id: string; reviewerName: string; rating: number; comment: string }>;
}) {
  const { t, locale } = useI18n();
  const { user } = useAuth();

  const firstVacant = stay.beds.find((b) => !b.isOccupied && !heldBedIds.includes(b.id));
  const [activePhoto, setActivePhoto] = useState(0);
  const [selectedBedId, setSelectedBedId] = useState(firstVacant?.id ?? "");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");

  const handleBedRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBedId) return;
    setSubmitting(true);
    setFeedback(null);
    const res = await fetch(`/api/stays/${stay.id}/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bedId: selectedBedId, message })
    });
    const data = (await res.json()) as { error?: string };
    if (res.ok) {
      setFeedback({
        type: "ok",
        text: "Bed hold request sent! Once the owner accepts, the bed is held for 48 hours."
      });
      setMessage("");
    } else {
      setFeedback({ type: "err", text: data.error ?? "Could not send request." });
    }
    setSubmitting(false);
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "listing",
        targetId: stay.id,
        reason: reportReason,
        details: reportDetails
      })
    });
    const data = (await res.json()) as { error?: string };
    if (res.ok) {
      setShowReport(false);
      setReportReason("");
      setReportDetails("");
      setFeedback({ type: "ok", text: "Report submitted to the admin moderation queue." });
    } else {
      setFeedback({ type: "err", text: data.error ?? "Sign in to report a listing." });
    }
    setSubmitting(false);
  };

  return (
    <div className="space-y-6">
      <Link
        href="/stays"
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to stays
      </Link>

      {stay.status === "unconfirmed" && (
        <div className="flex items-start gap-2 rounded-card border border-warning/35 bg-warning-soft p-4 text-sm text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Owner has not confirmed vacancy in the last 5 days. This listing is marked{" "}
            <strong>unconfirmed</strong> and will auto-hide after 10 days without reply.
          </p>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-card border p-4 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-primary/25 bg-primary-soft text-primary"
              : "border-danger/30 bg-danger-soft text-danger"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Exact PDF mobile order: 1. Gallery -> 2. Name/loc -> 3. Cost -> 4. Verification -> 5. Amenities -> 6. Owner -> 7. Enquiry */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* 1. Photo gallery + 2. Property name & location */}
        <div className="space-y-6 lg:col-span-8">
          <div className="overflow-hidden rounded-card border border-border bg-canvas">
            <div className="aspect-[16/10] w-full bg-surface">
              <SafeImage
                src={stay.photos[activePhoto] ?? stay.photos[0]}
                alt={`${stay.title} room photograph`}
                eager
              />
            </div>
            {stay.photos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto border-t border-border p-3">
                {stay.photos.map((p, idx) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setActivePhoto(idx)}
                    className={`h-14 w-20 shrink-0 overflow-hidden rounded-control border ${
                      activePhoto === idx ? "border-primary ring-2 ring-primary/20" : "border-border"
                    }`}
                  >
                    <SafeImage src={p} alt={`View ${idx + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral" className="capitalize">{stay.propertyType}</Badge>
              <Badge tone="neutral" className="capitalize">
                {stay.genderAllowed === "any" ? "Co-ed" : stay.genderAllowed}
              </Badge>
              {stay.isBroker && (
                <Badge tone="dark">Broker · Fee {formatINR(stay.brokerFee)}</Badge>
              )}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {locale === "bn" && stay.titleBn ? stay.titleBn : stay.title}
            </h1>
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                {stay.address} · <strong>{stay.distanceKm} km</strong> from campus
              </span>
            </p>
          </div>

          {/* 3. Mobile Cost Breakdown (shown right below name & location on mobile) */}
          <div className="lg:hidden">
            <CostBox cost={stay.costBreakdown} variant="breakdown" isBroker={stay.isBroker} />
          </div>

          {/* 4. Verification information */}
          <Card className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="text-base font-bold text-ink">Verification information</h2>
              <TrustBadge
                level={stay.trustLevel}
                expiresAt={stay.trustExpiresAt}
                checkedBy={stay.safetyCheck?.verifierName}
                checkedAt={stay.safetyCheck?.checkedAt}
              />
            </div>

            {stay.safetyCheck ? (
              <>
                <p className="text-xs text-muted">
                  Checked by <strong className="text-ink">{stay.safetyCheck.verifierName}</strong> on{" "}
                  {new Date(stay.safetyCheck.checkedAt).toLocaleDateString()}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    ["Exit path clear", stay.safetyCheck.exitClear],
                    ["Electrical wiring visually safe", stay.safetyCheck.electricalSafeVisual],
                    ["Corridor lighting adequate", stay.safetyCheck.lightingAdequate],
                    ["Clean drinking water (visual)", stay.safetyCheck.waterCleanVisual],
                    ["Lockable room doors", stay.safetyCheck.lockableDoors]
                  ].map(([label, ok]) => (
                    <div key={label as string} className="flex items-center gap-2 text-sm text-ink">
                      {ok ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                      )}
                      <span>{label as string}</span>
                    </div>
                  ))}
                </div>
                {stay.safetyCheck.notes && (
                  <p className="text-sm text-muted">{stay.safetyCheck.notes}</p>
                )}
                <p className="rounded-control border border-border bg-surface px-3 py-2 text-xs text-muted">
                  {stay.safetyCheck.disclaimer}
                </p>
              </>
            ) : (
              <TrustBadge level={stay.trustLevel} expiresAt={stay.trustExpiresAt} showExplanation />
            )}
          </Card>

          {/* 5. Amenities & House Rules */}
          <Card className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-ink">Amenities</h2>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {stay.amenities.map((a) => (
                  <Badge key={a} tone="neutral">{a}</Badge>
                ))}
              </div>
            </div>
            <div className="border-t border-border pt-4">
              <h3 className="text-sm font-semibold text-ink">Rules & notice terms</h3>
              <p className="mt-1 text-xs text-muted">
                Notice period: <strong className="text-ink">{stay.noticeDays} days</strong>
              </p>
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-ink">
                {stay.rules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          </Card>

          {/* 6. Owner information */}
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-primary">
                <User className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">{stay.ownerName}</p>
                <p className="text-xs text-muted">
                  {stay.isBroker
                    ? `Disclosed broker · Fee ${formatINR(stay.brokerFee)}`
                    : "Direct property owner · No broker fee"}
                </p>
              </div>
            </div>
            <a
              href={`tel:${stay.ownerPhone}`}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-control border border-border px-3.5 text-sm font-medium text-ink hover:bg-surface"
            >
              <Phone className="h-4 w-4 text-primary" aria-hidden="true" />
              {stay.ownerPhone}
            </a>
          </Card>

          {/* Verified Reviews */}
          <Card className="space-y-3">
            <h2 className="text-base font-bold text-ink">Verified student reviews</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-muted">
                No reviews yet. Only confirmed residents can post reviews.
              </p>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="border-t border-border pt-3 first:border-t-0 first:pt-0">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm text-ink">{rev.reviewerName}</strong>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink">
                      <Star className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden="true" />
                      {rev.rating}/5
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">{rev.comment}</p>
                </div>
              ))
            )}
          </Card>
        </div>

        {/* 7. Sticky Desktop Cost + Contact / Enquiry Column */}
        <div id="enquiry-section" className="scroll-mt-24 space-y-5 lg:sticky lg:top-[84px] lg:col-span-4">
          <div className="hidden lg:block">
            <CostBox cost={stay.costBreakdown} variant="breakdown" isBroker={stay.isBroker} />
          </div>

          <Card className="space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <BedDouble className="h-5 w-5 text-primary" aria-hidden="true" />
              Request a 48-hour bed hold
            </h2>
            <p className="text-xs text-muted">
              A student can hold one bed at a time. Inspect the room in person before paying.
            </p>

            <form onSubmit={(e) => void handleBedRequest(e)} className="space-y-3">
              <div className="space-y-2">
                {stay.beds.map((bed) => {
                  const isHeld = heldBedIds.includes(bed.id);
                  const unavailable = bed.isOccupied || isHeld;
                  return (
                    <label
                      key={bed.id}
                      className={`flex min-h-[44px] cursor-pointer items-center justify-between rounded-control border px-3 text-sm ${
                        selectedBedId === bed.id ? "border-primary bg-primary-soft" : "border-border"
                      } ${unavailable ? "cursor-not-allowed opacity-50" : ""}`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="bed"
                          disabled={unavailable}
                          checked={selectedBedId === bed.id}
                          onChange={() => setSelectedBedId(bed.id)}
                          className="accent-[#126344]"
                        />
                        {bed.label}
                      </span>
                      <span className="text-xs font-medium">
                        {bed.isOccupied ? "Occupied" : isHeld ? "Held (48h)" : "Vacant"}
                      </span>
                    </label>
                  );
                })}
              </div>

              <FormField id="hold-msg" label="Note for owner">
                <Textarea
                  id="hold-msg"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Preferred visit time..."
                />
              </FormField>

              {!user && (
                <p className="text-xs text-warning">
                  Please <Link href="/account" className="font-semibold underline">sign in</Link> first to send a bed request.
                </p>
              )}

              <Button
                type="submit"
                className="w-full"
                loading={submitting}
                disabled={!selectedBedId}
              >
                {t.stays.seeRoomBeforePay}
              </Button>
            </form>
          </Card>

          <div className="text-center">
            <Button variant="ghost" size="sm" onClick={() => setShowReport((v) => !v)}>
              <Flag className="h-4 w-4 text-danger" aria-hidden="true" />
              Report this listing
            </Button>
          </div>

          {showReport && (
            <Card className="space-y-3 border-danger/35">
              <h3 className="text-sm font-bold text-danger">Report listing to admin</h3>
              <form onSubmit={(e) => void handleReport(e)} className="space-y-3">
                <FormField id="rep-reason" label="Reason">
                  <Input
                    id="rep-reason"
                    required
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="e.g. Fake photos, wrong rent, undisclosed broker"
                  />
                </FormField>
                <FormField id="rep-details" label="Details">
                  <Textarea
                    id="rep-details"
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                  />
                </FormField>
                <Button type="submit" variant="danger" className="w-full" loading={submitting}>
                  Submit report
                </Button>
              </form>
            </Card>
          )}
        </div>
      </div>

      {/* Sticky Mobile Bottom Enquiry Bar (PDF Page 5: does not cover important content thanks to main pb-28) */}
      <div className="safe-bottom fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-canvas/98 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-lg font-bold leading-none tabular-nums text-primary">
              {formatINR(stay.costBreakdown.totalMonthly)}
              <span className="text-xs font-normal text-muted">/mo</span>
            </p>
            <p className="mt-1 text-[11px] text-muted">True monthly cost</p>
          </div>
          <a
            href="#enquiry-section"
            className="inline-flex min-h-[44px] items-center justify-center rounded-control bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Enquire / hold bed
          </a>
        </div>
      </div>
    </div>
  );
}
