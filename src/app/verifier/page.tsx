"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { TrustBadge } from "@/components/TrustBadge";
import { Button, Card, FormField, Select, Textarea } from "@/components/ui/primitives";
import type { TrustLevel } from "@/modules/stays";

export default function VerifierPage() {
  const { user, loading: authLoading } = useAuth();
  const [stays, setStays] = useState<Array<{ id: string; title: string; address: string; trustLevel: TrustLevel }>>([]);
  const [listingId, setListingId] = useState("");
  const [trustLevel, setTrustLevel] = useState<"L1" | "L2" | "L3">("L3");
  const [exitClear, setExitClear] = useState(true);
  const [electricalSafeVisual, setElectricalSafeVisual] = useState(true);
  const [lightingAdequate, setLightingAdequate] = useState(true);
  const [waterCleanVisual, setWaterCleanVisual] = useState(true);
  const [lockableDoors, setLockableDoors] = useState(true);
  const [notes, setNotes] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const load = async () => {
    const res = await fetch("/api/stays?includeAll=true", { cache: "no-store" });
    if (res.ok) {
      const d = (await res.json()) as {
        stays: Array<{ id: string; title: string; address: string; trustLevel: TrustLevel }>;
      };
      setStays(d.stays);
      if (!listingId && d.stays[0]) setListingId(d.stays[0].id);
    }
  };

  useEffect(() => {
    if (user && (user.roles.includes("verifier") || user.roles.includes("admin"))) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (authLoading) return <p className="py-12 text-center text-sm text-muted">Loading...</p>;
  if (!user || (!user.roles.includes("verifier") && !user.roles.includes("admin"))) {
    return (
      <Card className="mx-auto max-w-md space-y-3 py-10 text-center">
        <ShieldCheck className="mx-auto h-8 w-8 text-primary" aria-hidden="true" />
        <h1 className="text-xl font-bold text-ink">Field Verifier portal</h1>
        <p className="text-sm text-muted">
          Switch to the demo verifier account (Ananya Roy) or admin to record in-person visual safety checks.
        </p>
        <Link href="/account"><Button>Go to Account</Button></Link>
      </Card>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/verifier/checks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listingId,
        trustLevel,
        exitClear,
        electricalSafeVisual,
        lightingAdequate,
        waterCleanVisual,
        lockableDoors,
        phoneVerified: true,
        ownerIdChecked: trustLevel !== "L1",
        siteVisited: trustLevel === "L3",
        notes
      })
    });
    if (res.ok) {
      setFeedback({ ok: true, text: `Saved check and updated listing trust badge to ${trustLevel}.` });
      setNotes("");
      await load();
    } else {
      setFeedback({ ok: false, text: "Could not save safety check." });
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Field Verifier Checklist</h1>
        <p className="text-sm text-muted">
          Record in-person verification and visual safety observations. Never collect or upload Aadhaar copies.
        </p>
      </div>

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

      <Card className="space-y-4">
        <p className="rounded-control bg-warning-soft px-3 py-2 text-xs font-medium text-warning">
          Reminder: This safety check is visual only, not a structural safety certificate.
        </p>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <FormField id="v-stay" label="Select listing">
            <Select id="v-stay" value={listingId} onChange={(e) => setListingId(e.target.value)}>
              {stays.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.trustLevel}) — {s.address}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="v-lvl" label="Assign trust level">
            <Select id="v-lvl" value={trustLevel} onChange={(e) => setTrustLevel(e.target.value as "L1" | "L2" | "L3")}>
              <option value="L1">L1 · Phone confirmed</option>
              <option value="L2">L2 · Owner checked offline</option>
              <option value="L3">L3 · Visited & visual safety check</option>
            </Select>
          </FormField>

          <div className="grid gap-2 sm:grid-cols-2">
            {[
              ["Exit path clear", exitClear, setExitClear],
              ["Electrical wiring visually safe", electricalSafeVisual, setElectricalSafeVisual],
              ["Corridor lighting adequate", lightingAdequate, setLightingAdequate],
              ["Drinking water visually clean", waterCleanVisual, setWaterCleanVisual],
              ["Lockable doors & windows", lockableDoors, setLockableDoors]
            ].map(([label, checked, setter]) => (
              <label
                key={label as string}
                className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-control border border-border bg-canvas px-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={checked as boolean}
                  onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                />
                {label as string}
              </label>
            ))}
          </div>

          <FormField id="v-notes" label="Visit observations">
            <Textarea id="v-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Describe exits, water filter, corridor lighting..." />
          </FormField>
          <Button type="submit" className="w-full">Save verification & update badge</Button>
        </form>
      </Card>

      <div className="space-y-2">
        <h2 className="text-base font-bold text-ink">All listings status</h2>
        {stays.map((s) => (
          <Card key={s.id} className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">{s.title}</p>
              <p className="text-xs text-muted">{s.address}</p>
            </div>
            <TrustBadge level={s.trustLevel} />
          </Card>
        ))}
      </div>
    </div>
  );
}
