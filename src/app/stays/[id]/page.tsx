"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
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
  Star
} from "lucide-react";
import { TrustBadge } from "@/components/TrustBadge";
import { CostBox } from "@/components/CostBox";
import { Badge, Button, Card, FormField, Textarea, Input } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/auth/context";
import type { CostBreakdown, StayListingStatus, TrustLevel } from "@/modules/stays";
import { formatINR } from "@/lib/utils";

interface StayDetail {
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
  lastVacancyConfirmedAt: string | null;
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

export default function StayDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useI18n();
  const { user } = useAuth();

  const [stay, setStay] = useState<StayDetail | null>(null);
  const [heldBedIds, setHeldBedIds] = useState<string[]>([]);
  const [reviews, setReviews] = useState<Array<{ id: string; reviewerName: string; rating: number; comment: string }>>([]);
  const [selectedBedId, setSelectedBedId] = useState("");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Report state (TC-12)
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");

  useEffect(() => {
    void (async () => {
      const res = await fetch(`/api/stays/${id}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          stay: StayDetail;
          heldBedIds: string[];
          reviews: Array<{ id: string; reviewerName: string; rating: number; comment: string }>;
        };
        setStay(data.stay);
        setHeldBedIds(data.heldBedIds);
        setReviews(data.reviews);
        const firstVacant = data.stay.beds.find(
          (b) => !b.isOccupied && !data.heldBedIds.includes(b.id)
        );
        if (firstVacant) setSelectedBedId(firstVacant.id);
      }
    })();
  }, [id]);

  const handleBedRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBedId) return;
    setSubmitting(true);
    setFeedback(null);
    const res = await fetch(`/api/stays/${id}/requests`, {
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
        targetId: id,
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

  if (!stay) {
    return <p className="py-12 text-center text-sm text-muted">{t.common.loading}</p>;
  }

  return (
    <div className="space-y-6">
      <Link href="/stays" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to search
      </Link>

      {stay.status === "unconfirmed" && (
        <div className="flex items-start gap-2 rounded-card border border-warning/40 bg-warning-soft p-4 text-sm text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Owner has not confirmed vacancy in the last 5 days. This listing is marked <strong>unconfirmed</strong> and will auto-hide after 10 days without reply.
          </p>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-card border p-4 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-success/30 bg-success-soft text-success"
              : "border-danger/30 bg-danger-soft text-danger"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Photos, badge, safety, rules, reviews */}
        <div className="space-y-6 lg:col-span-2">
          <div className="overflow-hidden rounded-card border border-border bg-surface">
            <img
              src={stay.photos[0]}
              alt={`${stay.title} room photo`}
              className="h-64 w-full object-cover sm:h-80"
            />
            <div className="space-y-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <TrustBadge
                  level={stay.trustLevel}
                  expiresAt={stay.trustExpiresAt}
                  checkedBy={stay.safetyCheck?.verifierName}
                  checkedAt={stay.safetyCheck?.checkedAt}
                  showExplanation
                />
                {stay.isBroker && (
                  <Badge tone="accent">Broker · Fee {formatINR(stay.brokerFee)}</Badge>
                )}
              </div>
              <h1 className="text-2xl font-bold text-ink">
                {locale === "bn" && stay.titleBn ? stay.titleBn : stay.title}
              </h1>
              <p className="flex items-center gap-1.5 text-sm text-muted">
                <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                {stay.address} · <strong>{stay.distanceKm} km</strong> from campus
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {stay.amenities.map((a) => (
                  <Badge key={a} tone="neutral">{a}</Badge>
                ))}
              </div>
            </div>
          </div>

          {/* Safety check details (Section 5.1) */}
          {stay.safetyCheck && (
            <Card className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-ink">Field verifier safety check</h2>
                <span className="text-xs text-muted">
                  Checked by {stay.safetyCheck.verifierName} · {new Date(stay.safetyCheck.checkedAt).toLocaleDateString()}
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ["Exit path clear", stay.safetyCheck.exitClear],
                  ["Electrical wiring visually safe", stay.safetyCheck.electricalSafeVisual],
                  ["Corridor lighting adequate", stay.safetyCheck.lightingAdequate],
                  ["Clean drinking water (visual)", stay.safetyCheck.waterCleanVisual],
                  ["Lockable room doors", stay.safetyCheck.lockableDoors]
                ].map(([label, ok]) => (
                  <div key={label as string} className="flex items-center gap-2 text-sm">
                    {ok ? (
                      <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 text-danger" aria-hidden="true" />
                    )}
                    <span>{label as string}</span>
                  </div>
                ))}
              </div>
              {stay.safetyCheck.notes && (
                <p className="text-xs text-muted">{stay.safetyCheck.notes}</p>
              )}
              <p className="rounded-control bg-warning-soft px-3 py-2 text-xs font-medium text-warning">
                {stay.safetyCheck.disclaimer}
              </p>
            </Card>
          )}

          {/* House Rules */}
          <Card className="space-y-2">
            <h2 className="text-base font-bold text-ink">Rules & notice terms</h2>
            <p className="text-xs text-muted">Notice period: <strong>{stay.noticeDays} days</strong></p>
            <ul className="list-inside list-disc space-y-1 text-sm text-ink">
              {stay.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </Card>

          {/* Verified Reviews */}
          <Card className="space-y-3">
            <h2 className="text-base font-bold text-ink">Verified student reviews</h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-muted">No reviews yet. Only confirmed residents can post reviews.</p>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="border-t border-border pt-3 first:border-t-0 first:pt-0">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm text-ink">{rev.reviewerName}</strong>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink">
                      <Star className="h-3.5 w-3.5 fill-accent text-accent" aria-hidden="true" />
                      {rev.rating}/5
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">{rev.comment}</p>
                </div>
              ))
            )}
          </Card>
        </div>

        {/* Right: CostBox, Bed Hold, Report */}
        <div className="space-y-5">
          <CostBox cost={stay.costBreakdown} variant="breakdown" isBroker={stay.isBroker} />

          <Card className="space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <BedDouble className="h-5 w-5 text-primary" aria-hidden="true" />
              Request a 48-hour bed hold
            </h2>
            <p className="text-xs text-muted">
              A student can hold one bed at a time. Owner: <strong>{stay.ownerName}</strong>{" "}
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3 w-3" aria-hidden="true" />
                {stay.ownerPhone}
              </span>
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
                        />
                        {bed.label}
                      </span>
                      <span className="text-xs font-semibold">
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

              {/* Section 5.1 exact required contact button copy */}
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
            <Card className="space-y-3 border-danger/40">
              <h3 className="text-sm font-bold text-danger">Report listing to admin</h3>
              <form onSubmit={(e) => void handleReport(e)} className="space-y-3">
                <FormField id="rep-reason" label="Reason">
                  <Input
                    id="rep-reason"
                    required
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="e.g. Fake photos, wrong rent, broker undisclosed"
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
    </div>
  );
}
