"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Shield, RefreshCw, Flag, Megaphone, History, Users } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { Badge, Button, Card, FormField, Input, Select } from "@/components/ui/primitives";
import { TrustBadge } from "@/components/TrustBadge";
import { formatINR } from "@/lib/utils";
import type { TrustLevel } from "@/modules/stays";

interface AdminData {
  metrics: {
    liveListings: number;
    unconfirmedListings: number;
    hiddenStaleListings: number;
    pendingApproval: number;
    openReports: number;
    vegOrdersTomorrow: number;
    activeBooks: number;
  };
  stays: Array<{
    id: string;
    title: string;
    computedStatus: string;
    trustLevel: TrustLevel;
    rentMonthly: number;
    oddPriceFlag: boolean;
    duplicatePhotoFlag: boolean;
  }>;
  reports: Array<{
    id: string;
    reporterName: string;
    targetLabel: string;
    reason: string;
    details: string;
    status: string;
    strikeIssued: boolean;
  }>;
  users: Array<{
    id: string;
    fullName: string;
    email: string;
    roles: string[];
    strikeCount: number;
    banned: boolean;
  }>;
  vegItems: Array<{ id: string; name: string; unit: string; pricePerUnit: number; available: boolean }>;
  vegPriceDate: string;
  sponsors: Array<{ id: string; title: string; description: string; category: string }>;
  auditLogs: Array<{ id: string; actorName: string; action: string; entityType: string; createdAt: string }>;
}

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<"listings" | "reports" | "prices" | "roles" | "sponsors" | "audit">("listings");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [priceEdits, setPriceEdits] = useState<Record<string, number>>({});

  // Sponsor form
  const [spTitle, setSpTitle] = useState("");
  const [spDesc, setSpDesc] = useState("");
  const [spCategory, setSpCategory] = useState("stationery");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const d = (await res.json()) as AdminData;
      setData(d);
      const map: Record<string, number> = {};
      for (const it of d.vegItems) map[it.id] = it.pricePerUnit;
      setPriceEdits(map);
    }
  }, []);

  useEffect(() => {
    if (user && user.roles.includes("admin")) {
      void load();
    }
  }, [user, load]);

  if (authLoading) return <p className="py-12 text-center text-sm text-muted">Loading...</p>;
  if (!user || !user.roles.includes("admin")) {
    return (
      <Card className="mx-auto max-w-md space-y-3 py-10 text-center">
        <Shield className="mx-auto h-8 w-8 text-primary" aria-hidden="true" />
        <h1 className="text-xl font-bold text-ink">Admin console</h1>
        <p className="text-sm text-muted">
          Switch to the demo admin account (Sourav Mukherjee) to approve listings, publish daily prices, handle reports, and review the audit log.
        </p>
        <Link href="/account"><Button>Go to Account</Button></Link>
      </Card>
    );
  }

  const runStalenessJob = async () => {
    const res = await fetch("/api/admin/overview", { method: "POST" });
    if (res.ok) {
      const out = (await res.json()) as { markedUnconfirmed: number; markedHidden: number };
      setFeedback({
        ok: true,
        text: `Staleness check done: ${out.markedUnconfirmed} unconfirmed, ${out.markedHidden} hidden (silent 10+ days).`
      });
      await load();
    }
  };

  const actOnListing = async (id: string, action: "approve" | "reject" | "hide", trustLevel?: TrustLevel) => {
    const res = await fetch(`/api/stays/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, trustLevel })
    });
    if (res.ok) {
      setFeedback({ ok: true, text: `Listing updated (${action}).` });
      await load();
    }
  };

  const resolveReport = async (id: string, issueStrike: boolean) => {
    const res = await fetch(`/api/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "resolved",
        resolutionNote: issueStrike ? "Confirmed violation; strike issued." : "Reviewed and closed.",
        issueStrike
      })
    });
    if (res.ok) {
      setFeedback({ ok: true, text: issueStrike ? "Report resolved & strike issued." : "Report resolved." });
      await load();
    }
  };

  const publishPrices = async () => {
    if (!data) return;
    const res = await fetch("/api/veg/prices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        priceDate: new Date().toISOString().slice(0, 10),
        prices: data.vegItems.map((it) => ({
          vegItemId: it.id,
          pricePerUnit: priceEdits[it.id] ?? it.pricePerUnit,
          available: true
        }))
      })
    });
    if (res.ok) {
      setFeedback({ ok: true, text: "Daily vegetable price board published!" });
      await load();
    }
  };

  const addSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/sponsors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: spTitle,
        description: spDesc,
        category: spCategory,
        ctaUrl: "/legal#sponsors"
      })
    });
    if (res.ok) {
      setSpTitle("");
      setSpDesc("");
      setFeedback({ ok: true, text: "Clearly labelled Sponsored offer added." });
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Admin Console</h1>
          <p className="text-sm text-muted">
            Approvals, staleness & odd-price checks, daily vegetable prices, moderation reports, sponsors & audit log.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void runStalenessJob()}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Run 10-day staleness check
        </Button>
      </div>

      {feedback && (
        <div className="rounded-card border border-success/30 bg-success-soft p-3 text-sm font-medium text-success">
          {feedback.text}
        </div>
      )}

      {/* Metrics */}
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {[
            ["Live", data.metrics.liveListings],
            ["Pending", data.metrics.pendingApproval],
            ["Unconfirmed", data.metrics.unconfirmedListings],
            ["Hidden stale", data.metrics.hiddenStaleListings],
            ["Open reports", data.metrics.openReports],
            ["Veg orders", data.metrics.vegOrdersTomorrow],
            ["Active books", data.metrics.activeBooks]
          ].map(([label, val]) => (
            <Card key={label as string} className="p-3 text-center">
              <p className="text-[11px] text-muted">{label as string}</p>
              <p className="text-xl font-bold text-ink">{val as number}</p>
            </Card>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          ["listings", "Listings & approvals"],
          ["reports", "Reports queue"],
          ["prices", "Veg price board"],
          ["roles", "Users & roles"],
          ["sponsors", "Sponsors"],
          ["audit", "Audit log"]
        ].map(([k, lbl]) => (
          <Button
            key={k}
            size="sm"
            variant={tab === k ? "primary" : "secondary"}
            onClick={() => setTab(k as typeof tab)}
          >
            {lbl}
          </Button>
        ))}
      </div>

      {tab === "listings" && (
        <div className="space-y-3">
          {data?.stays.map((s) => (
            <Card key={s.id} className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm text-ink">{s.title}</strong>
                  <TrustBadge level={s.trustLevel} />
                  <Badge tone={s.computedStatus === "live" ? "success" : s.computedStatus === "hidden" ? "danger" : "warning"}>
                    {s.computedStatus}
                  </Badge>
                  {s.oddPriceFlag && <Badge tone="danger">Odd price flag</Badge>}
                  {s.duplicatePhotoFlag && <Badge tone="danger">Duplicate photo</Badge>}
                </div>
                <p className="text-xs text-muted">Rent {formatINR(s.rentMonthly)}/mo</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {s.computedStatus !== "live" && (
                  <Button size="sm" onClick={() => void actOnListing(s.id, "approve", "L1")}>
                    Approve (L1)
                  </Button>
                )}
                <Button size="sm" variant="secondary" onClick={() => void actOnListing(s.id, "hide")}>
                  Hide
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "reports" && (
        <div className="space-y-3">
          {data?.reports.map((r) => (
            <Card key={r.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <strong className="flex items-center gap-1.5 text-sm text-ink">
                  <Flag className="h-4 w-4 text-danger" aria-hidden="true" />
                  {r.targetLabel} — {r.reason}
                </strong>
                <Badge tone={r.status === "open" ? "danger" : "success"}>{r.status}</Badge>
              </div>
              <p className="text-xs text-muted">Reported by {r.reporterName}</p>
              <p className="text-sm text-ink">{r.details}</p>
              {r.status === "open" && (
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => void resolveReport(r.id, false)}>
                    Resolve (no strike)
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => void resolveReport(r.id, true)}>
                    Resolve & issue strike
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {tab === "prices" && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">Daily vegetable price board</h2>
            <Button size="sm" onClick={() => void publishPrices()}>Publish prices</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data?.vegItems.map((it) => (
              <FormField key={it.id} id={`vp-${it.id}`} label={`${it.name} (per ${it.unit})`}>
                <Input
                  id={`vp-${it.id}`}
                  type="number"
                  value={priceEdits[it.id] ?? it.pricePerUnit}
                  onChange={(e) => setPriceEdits((prev) => ({ ...prev, [it.id]: Number(e.target.value) }))}
                />
              </FormField>
            ))}
          </div>
        </Card>
      )}

      {tab === "roles" && (
        <div className="space-y-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            Accounts & strikes
          </h2>
          {data?.users.map((u) => (
            <Card key={u.id} className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-ink">{u.fullName}</p>
                <p className="text-xs text-muted">{u.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="primary">{u.roles.join(", ")}</Badge>
                {u.strikeCount > 0 && <Badge tone="danger">{u.strikeCount} strike(s)</Badge>}
                {u.banned && <Badge tone="danger">Banned</Badge>}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "sponsors" && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <Megaphone className="h-4 w-4 text-primary" aria-hidden="true" />
              Add labelled local sponsor (never changes trust level)
            </h2>
            <form onSubmit={(e) => void addSponsor(e)} className="grid gap-3 sm:grid-cols-3">
              <Input required value={spTitle} onChange={(e) => setSpTitle(e.target.value)} placeholder="Business name" />
              <Select value={spCategory} onChange={(e) => setSpCategory(e.target.value)}>
                <option value="stationery">Stationery</option>
                <option value="tiffin">Tiffin</option>
                <option value="cycle">Cycle repair</option>
                <option value="library">Study library</option>
              </Select>
              <Button type="submit">Add Sponsored offer</Button>
              <Input required value={spDesc} onChange={(e) => setSpDesc(e.target.value)} placeholder="Short offer description" className="sm:col-span-3" />
            </form>
          </Card>
          {data?.sponsors.map((sp) => (
            <Card key={sp.id} className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-ink">{sp.title}</p>
                <p className="text-xs text-muted">{sp.description}</p>
              </div>
              <Badge tone="dark">Sponsored</Badge>
            </Card>
          ))}
        </div>
      )}

      {tab === "audit" && (
        <Card className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <History className="h-4 w-4 text-primary" aria-hidden="true" />
            System audit log
          </h2>
          <div className="divide-y divide-border text-xs">
            {data?.auditLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <strong className="text-ink">{log.action}</strong>{" "}
                  <span className="text-muted">by {log.actorName} ({log.entityType})</span>
                </div>
                <span className="text-muted">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
