"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { KeyRound, CheckCircle2, Plus, TrendingUp, AlertCircle } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { Badge, Button, Card, FormField, Input, Select } from "@/components/ui/primitives";
import { TrustBadge } from "@/components/TrustBadge";
import { formatINR } from "@/lib/utils";
import type { TrustLevel } from "@/modules/stays";

interface OwnerOverview {
  stays: Array<{
    id: string;
    title: string;
    computedStatus: string;
    trustLevel: TrustLevel;
    rentMonthly: number;
    lastVacancyConfirmedAt: string | null;
    beds: Array<{ id: string; label: string; isOccupied: boolean }>;
  }>;
  requests: Array<{
    id: string;
    stayTitle: string;
    bedLabel: string;
    studentName: string;
    message: string;
    status: string;
    holdExpiresAt: string | null;
  }>;
  receipts: Array<{
    id: string;
    studentName: string;
    propertyTitle: string;
    monthLabel: string;
    amount: number;
    upiReference: string;
    ownerConfirmed: boolean;
  }>;
  complaints: Array<{
    id: string;
    studentName: string;
    propertyTitle: string;
    title: string;
    description: string;
    status: string;
    ownerResponse: string;
  }>;
  demandByArea: Array<{ areaId: string; areaName: string; searches: number; avgBudget: number }>;
  areas: Array<{ id: string; name: string }>;
}

export default function OwnerPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<OwnerOverview | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Add listing state
  const [title, setTitle] = useState("");
  const [areaId, setAreaId] = useState("area_8b");
  const [propertyType, setPropertyType] = useState("mess");
  const [genderAllowed, setGenderAllowed] = useState("boys");
  const [address, setAddress] = useState("");
  const [rentMonthly, setRentMonthly] = useState("2800");
  const [deposit, setDeposit] = useState("5600");
  const [isBroker, setIsBroker] = useState(false);
  const [brokerFee, setBrokerFee] = useState("0");

  const load = useCallback(async () => {
    const res = await fetch("/api/owner/overview", { cache: "no-store" });
    if (res.ok) setData((await res.json()) as OwnerOverview);
  }, []);

  useEffect(() => {
    if (user && (user.roles.includes("owner") || user.roles.includes("admin"))) {
      void load();
    }
  }, [user, load]);

  if (authLoading) return <p className="py-12 text-center text-sm text-muted">Loading...</p>;
  if (!user || (!user.roles.includes("owner") && !user.roles.includes("admin"))) {
    return (
      <Card className="mx-auto max-w-md space-y-3 py-10 text-center">
        <KeyRound className="mx-auto h-8 w-8 text-primary" aria-hidden="true" />
        <h1 className="text-xl font-bold text-ink">Owner portal</h1>
        <p className="text-sm text-muted">
          Switch to the demo owner account (Subrata Ghosh) or sign in with an owner role to manage properties, bed holds, and rent confirmations.
        </p>
        <Link href="/account"><Button>Go to Account</Button></Link>
      </Card>
    );
  }

  const confirmVacancy = async (id: string) => {
    const res = await fetch(`/api/stays/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "confirm_vacancy" })
    });
    if (res.ok) {
      setFeedback({ ok: true, text: "Vacancy confirmed! Reset 10-day freshness timer." });
      await load();
    }
  };

  const actOnRequest = async (reqId: string, action: "accept" | "refuse" | "move_in") => {
    const res = await fetch(`/api/requests/${reqId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action })
    });
    const out = (await res.json()) as { error?: string };
    if (res.ok) {
      setFeedback({ ok: true, text: `Request updated: ${action}.` });
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Action blocked." });
    }
  };

  const confirmReceipt = async (id: string) => {
    const res = await fetch(`/api/mystay/receipts/${id}/confirm`, { method: "POST" });
    if (res.ok) {
      setFeedback({ ok: true, text: "Rent receipt confirmed." });
      await load();
    }
  };

  const resolveComplaint = async (id: string) => {
    const res = await fetch(`/api/mystay/complaints/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "resolved", ownerResponse: "Resolved by owner." })
    });
    if (res.ok) {
      setFeedback({ ok: true, text: "Complaint marked resolved." });
      await load();
    }
  };

  const submitListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/stays", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        areaId,
        propertyType,
        genderAllowed,
        address,
        lat: 22.497,
        lng: 88.372,
        isBroker,
        brokerFee: isBroker ? Number(brokerFee) : 0,
        roomLabel: "2-Sharing Room",
        capacity: 2,
        bedLabels: ["Bed A", "Bed B"],
        rentMonthly: Number(rentMonthly),
        electricityMonthly: 350,
        waterWifiMonthly: 200,
        mealEstimateMonthly: 1800,
        maintenanceMonthly: 100,
        commuteMonthly: 150,
        deposit: Number(deposit),
        noticeDays: 30,
        rules: ["Gate closes at 10:30 pm"],
        amenities: ["Wi-Fi", "Filtered Water"]
      })
    });
    const out = (await res.json()) as { error?: string };
    if (res.ok) {
      setShowAdd(false);
      setTitle("");
      setAddress("");
      setFeedback({ ok: true, text: "Listing submitted! Goes live only after admin approval." });
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Failed to create listing." });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Owner Dashboard</h1>
          <p className="text-sm text-muted">
            Manage properties, confirm vacancy every 10 days, handle 48h bed holds, and confirm UPI rent receipts.
          </p>
        </div>
        <Button onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add listing
        </Button>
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

      {showAdd && (
        <Card className="space-y-4 border-primary/40">
          <h2 className="text-base font-bold text-ink">Submit a new mess or PG (pending admin approval)</h2>
          <form onSubmit={(e) => void submitListing(e)} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FormField id="o-title" label="Property name">
              <Input id="o-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
            </FormField>
            <FormField id="o-area" label="Area">
              <Select id="o-area" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                {(data?.areas ?? []).map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </FormField>
            <FormField id="o-type" label="Type">
              <Select id="o-type" value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
                <option value="mess">Mess</option>
                <option value="pg">PG</option>
                <option value="hostel">Hostel</option>
                <option value="flat">Flat</option>
              </Select>
            </FormField>
            <FormField id="o-gender" label="Resident type">
              <Select id="o-gender" value={genderAllowed} onChange={(e) => setGenderAllowed(e.target.value)}>
                <option value="boys">Boys</option>
                <option value="girls">Girls</option>
                <option value="any">Any</option>
              </Select>
            </FormField>
            <FormField id="o-rent" label="Monthly rent (₹)">
              <Input id="o-rent" type="number" required value={rentMonthly} onChange={(e) => setRentMonthly(e.target.value)} />
            </FormField>
            <FormField id="o-dep" label="Deposit (₹)">
              <Input id="o-dep" type="number" required value={deposit} onChange={(e) => setDeposit(e.target.value)} />
            </FormField>
            <FormField id="o-addr" label="Address" className="sm:col-span-2">
              <Input id="o-addr" required value={address} onChange={(e) => setAddress(e.target.value)} />
            </FormField>
            <div className="flex flex-col justify-center gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-ink">
                <input type="checkbox" checked={isBroker} onChange={(e) => setIsBroker(e.target.checked)} />
                I am a broker (must disclose fee)
              </label>
              {isBroker && (
                <Input type="number" value={brokerFee} onChange={(e) => setBrokerFee(e.target.value)} placeholder="Broker fee (₹)" />
              )}
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <Button type="submit">Submit for admin approval</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Search demand insights */}
      {data && (
        <Card className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
            Student search demand by area
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.demandByArea.map((d) => (
              <div key={d.areaId} className="rounded-control border border-border bg-canvas p-3">
                <p className="text-sm font-semibold text-ink">{d.areaName}</p>
                <p className="text-xs text-muted">{d.searches} searches</p>
                <p className="text-xs font-medium text-primary">Avg budget {formatINR(d.avgBudget)}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Listings & Vacancy Confirmation */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">Your properties & 10-day vacancy check</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {(data?.stays ?? []).map((s) => (
            <Card key={s.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-ink">{s.title}</p>
                  <p className="text-xs text-muted">
                    Rent {formatINR(s.rentMonthly)} · {s.beds.filter((b) => !b.isOccupied).length} vacant bed(s)
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <TrustBadge level={s.trustLevel} />
                  <Badge
                    tone={
                      s.computedStatus === "live"
                        ? "success"
                        : s.computedStatus === "pending"
                        ? "primary"
                        : "warning"
                    }
                  >
                    {s.computedStatus}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                <span className="text-muted">
                  Confirmed:{" "}
                  {s.lastVacancyConfirmedAt
                    ? new Date(s.lastVacancyConfirmedAt).toLocaleDateString()
                    : "Never"}
                </span>
                <Button size="sm" variant="secondary" onClick={() => void confirmVacancy(s.id)}>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Confirm vacant
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Bed Requests */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">Bed hold requests</h2>
        {(data?.requests ?? []).length === 0 ? (
          <Card className="text-sm text-muted">No bed requests yet.</Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {data?.requests.map((r) => (
              <Card key={r.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-ink">{r.studentName}</strong>
                  <Badge tone={r.status === "held" ? "success" : r.status === "pending" ? "warning" : "neutral"}>
                    {r.status}
                  </Badge>
                </div>
                <p className="text-xs text-muted">{r.stayTitle} · {r.bedLabel}</p>
                <p className="text-sm text-ink">{r.message}</p>
                {r.status === "pending" && (
                  <div className="flex gap-2 pt-1">
                    <Button size="sm" onClick={() => void actOnRequest(r.id, "accept")}>
                      Accept (48h hold)
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => void actOnRequest(r.id, "refuse")}>
                      Refuse
                    </Button>
                  </div>
                )}
                {r.status === "held" && (
                  <Button size="sm" variant="primary" onClick={() => void actOnRequest(r.id, "move_in")}>
                    Confirm move-in
                  </Button>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Rent Receipts & Complaints */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-base font-bold text-ink">Rent receipts to confirm</h2>
          {(data?.receipts ?? []).map((rc) => (
            <Card key={rc.id} className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">{rc.studentName} · {formatINR(rc.amount)}</p>
                <p className="text-xs text-muted">{rc.monthLabel} · {rc.upiReference || "Cash"}</p>
              </div>
              {rc.ownerConfirmed ? (
                <Badge tone="success">Confirmed</Badge>
              ) : (
                <Button size="sm" onClick={() => void confirmReceipt(rc.id)}>Confirm</Button>
              )}
            </Card>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-ink">Resident complaints</h2>
          {(data?.complaints ?? []).map((c) => (
            <Card key={c.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <strong className="flex items-center gap-1.5 text-sm text-ink">
                  <AlertCircle className="h-4 w-4 text-warning" aria-hidden="true" />
                  {c.title}
                </strong>
                <Badge tone={c.status === "resolved" ? "success" : "warning"}>{c.status}</Badge>
              </div>
              <p className="text-xs text-muted">{c.studentName} · {c.propertyTitle}</p>
              <p className="text-sm text-ink">{c.description}</p>
              {c.status !== "resolved" && (
                <Button size="sm" variant="secondary" onClick={() => void resolveComplaint(c.id)}>
                  Mark resolved
                </Button>
              )}
            </Card>
          ))}
        </section>
      </div>
    </div>
  );
}
