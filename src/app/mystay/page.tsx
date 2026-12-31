"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Camera, Receipt, MessageSquareWarning, CheckCircle2, Clock } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { Badge, Button, Card, FormField, Input, Select, Textarea } from "@/components/ui/primitives";
import { SafeImage } from "@/components/SafeImage";
import { formatINR } from "@/lib/utils";

interface MyStayData {
  conditionReports: Array<{
    id: string;
    propertyTitle: string;
    phase: "move_in" | "move_out";
    depositAmount: number;
    noticeDays: number;
    termsSummary: string;
    photos: string[];
    createdAt: string;
  }>;
  rentReceipts: Array<{
    id: string;
    propertyTitle: string;
    monthLabel: string;
    amount: number;
    paymentMethod: string;
    upiReference: string;
    ownerConfirmed: boolean;
    createdAt: string;
  }>;
  complaints: Array<{
    id: string;
    propertyTitle: string;
    title: string;
    description: string;
    status: string;
    ownerResponse: string;
    createdAt: string;
  }>;
  properties: Array<{ id: string; title: string }>;
}

export default function MyStayPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<MyStayData | null>(null);
  const [tab, setTab] = useState<"photos" | "receipts" | "complaints">("receipts");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Condition report form
  const [condProperty, setCondProperty] = useState("stay_1");
  const [condPhase, setCondPhase] = useState<"move_in" | "move_out">("move_in");
  const [deposit, setDeposit] = useState("4800");
  const [noticeDays, setNoticeDays] = useState("30");
  const [terms, setTerms] = useState("");
  const [photoUrl, setPhotoUrl] = useState(
    "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=600&q=60"
  );

  // Rent receipt form
  const [rcptProperty, setRcptProperty] = useState("stay_1");
  const [monthLabel, setMonthLabel] = useState("January 2027");
  const [amount, setAmount] = useState("2750");
  const [method, setMethod] = useState<"upi" | "cash">("upi");
  const [upiRef, setUpiRef] = useState("");

  // Complaint form
  const [cmpProperty, setCmpProperty] = useState("stay_1");
  const [cmpTitle, setCmpTitle] = useState("");
  const [cmpDesc, setCmpDesc] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/mystay", { cache: "no-store" });
    if (res.ok) {
      setData((await res.json()) as MyStayData);
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  if (authLoading) return <p className="py-12 text-center text-sm text-muted">Loading...</p>;
  if (!user) {
    return (
      <Card className="mx-auto max-w-md space-y-3 py-10 text-center">
        <h1 className="text-xl font-bold text-ink">My Stay is private</h1>
        <p className="text-sm text-muted">
          Sign in to view your move-in photos, rent receipts, and complaints. Row-level privacy ensures no other student can see your records.
        </p>
        <Link href="/account">
          <Button>Sign in</Button>
        </Link>
      </Card>
    );
  }

  const submitCondition = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/mystay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "condition_report",
        data: {
          propertyId: condProperty,
          phase: condPhase,
          depositAmount: Number(deposit),
          noticeDays: Number(noticeDays),
          termsSummary: terms,
          photos: [photoUrl]
        }
      })
    });
    const out = (await res.json()) as { error?: string };
    if (res.ok) {
      setFeedback({ ok: true, text: "Condition report saved." });
      setTerms("");
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Failed to save." });
    }
  };

  const submitReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/mystay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "rent_receipt",
        data: {
          propertyId: rcptProperty,
          monthLabel,
          amount: Number(amount),
          paymentMethod: method,
          upiReference: upiRef
        }
      })
    });
    const out = (await res.json()) as { error?: string };
    if (res.ok) {
      setFeedback({ ok: true, text: "Rent receipt logged! Waiting for owner confirmation." });
      setUpiRef("");
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Failed to log receipt." });
    }
  };

  const submitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/mystay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "complaint",
        data: { propertyId: cmpProperty, title: cmpTitle, description: cmpDesc, photos: [] }
      })
    });
    const out = (await res.json()) as { error?: string };
    if (res.ok) {
      setFeedback({ ok: true, text: "Complaint raised and shared with the owner." });
      setCmpTitle("");
      setCmpDesc("");
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Failed to raise complaint." });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">My Stay</h1>
        <p className="text-sm text-muted">
          Private move-in/move-out photo records, rent receipts (pay directly via UPI or cash), and complaint tracker.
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

      <div className="flex flex-wrap gap-2">
        <Button variant={tab === "receipts" ? "primary" : "secondary"} size="sm" onClick={() => setTab("receipts")}>
          <Receipt className="h-4 w-4" aria-hidden="true" />
          Rent receipts
        </Button>
        <Button variant={tab === "photos" ? "primary" : "secondary"} size="sm" onClick={() => setTab("photos")}>
          <Camera className="h-4 w-4" aria-hidden="true" />
          Move-in photos & terms
        </Button>
        <Button variant={tab === "complaints" ? "primary" : "secondary"} size="sm" onClick={() => setTab("complaints")}>
          <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />
          Complaints
        </Button>
      </div>

      {tab === "receipts" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-base font-bold text-ink">Log a rent payment</h2>
            <p className="text-xs text-muted">
              CampusNest never processes money. Pay your owner directly via UPI or cash and save the receipt here.
            </p>
            <form onSubmit={(e) => void submitReceipt(e)} className="space-y-3">
              <FormField id="r-prop" label="Property">
                <Select id="r-prop" value={rcptProperty} onChange={(e) => setRcptProperty(e.target.value)}>
                  {(data?.properties ?? []).map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </Select>
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField id="r-month" label="Month">
                  <Input id="r-month" required value={monthLabel} onChange={(e) => setMonthLabel(e.target.value)} />
                </FormField>
                <FormField id="r-amt" label="Amount (₹)">
                  <Input id="r-amt" type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} />
                </FormField>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField id="r-meth" label="Method">
                  <Select id="r-meth" value={method} onChange={(e) => setMethod(e.target.value as "upi" | "cash")}>
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                  </Select>
                </FormField>
                <FormField id="r-upi" label="UPI reference ID">
                  <Input id="r-upi" value={upiRef} onChange={(e) => setUpiRef(e.target.value)} placeholder="e.g. UPI636..." />
                </FormField>
              </div>
              <Button type="submit" className="w-full">Save receipt for owner confirmation</Button>
            </form>
          </Card>

          <div className="space-y-3">
            <h2 className="text-base font-bold text-ink">Your receipts</h2>
            {(data?.rentReceipts ?? []).length === 0 ? (
              <Card className="text-sm text-muted">No rent receipts recorded yet.</Card>
            ) : (
              data?.rentReceipts.map((rc) => (
                <Card key={rc.id} className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{rc.monthLabel} · {formatINR(rc.amount)}</p>
                    <p className="text-xs text-muted">
                      {rc.propertyTitle} · {rc.paymentMethod.toUpperCase()}
                      {rc.upiReference ? ` · Ref: ${rc.upiReference}` : ""}
                    </p>
                  </div>
                  {rc.ownerConfirmed ? (
                    <Badge tone="success">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Confirmed
                    </Badge>
                  ) : (
                    <Badge tone="warning">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      Pending
                    </Badge>
                  )}
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "photos" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-base font-bold text-ink">Record move-in / move-out photos & terms</h2>
            <form onSubmit={(e) => void submitCondition(e)} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <FormField id="c-prop" label="Property">
                  <Select id="c-prop" value={condProperty} onChange={(e) => setCondProperty(e.target.value)}>
                    {(data?.properties ?? []).map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="c-phase" label="Phase">
                  <Select id="c-phase" value={condPhase} onChange={(e) => setCondPhase(e.target.value as "move_in" | "move_out")}>
                    <option value="move_in">Move-in</option>
                    <option value="move_out">Move-out</option>
                  </Select>
                </FormField>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField id="c-dep" label="Deposit (₹)">
                  <Input id="c-dep" type="number" value={deposit} onChange={(e) => setDeposit(e.target.value)} />
                </FormField>
                <FormField id="c-notice" label="Notice days">
                  <Input id="c-notice" type="number" value={noticeDays} onChange={(e) => setNoticeDays(e.target.value)} />
                </FormField>
              </div>
              <FormField id="c-photo" label="Room photo URL">
                <Input id="c-photo" required value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} />
              </FormField>
              <FormField id="c-terms" label="Written deposit & notice terms">
                <Textarea id="c-terms" required value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Condition of fan, walls, meter reading..." />
              </FormField>
              <Button type="submit" className="w-full">Save timestamped record</Button>
            </form>
          </Card>

          <div className="space-y-3">
            <h2 className="text-base font-bold text-ink">Saved records</h2>
            {(data?.conditionReports ?? []).map((rep) => (
              <Card key={rep.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <Badge tone="primary">{rep.phase === "move_in" ? "Move-in" : "Move-out"}</Badge>
                  <span className="text-xs text-muted">{new Date(rep.createdAt).toLocaleDateString()}</span>
                </div>
                <p className="font-semibold text-ink">{rep.propertyTitle}</p>
                <p className="text-xs text-muted">
                  Deposit: <strong>{formatINR(rep.depositAmount)}</strong> · Notice: <strong>{rep.noticeDays} days</strong>
                </p>
                <p className="text-sm text-ink">{rep.termsSummary}</p>
                {rep.photos[0] && (
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-control bg-surface">
                    <SafeImage src={rep.photos[0]} alt="Room condition photo" />
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === "complaints" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-base font-bold text-ink">Raise a maintenance complaint</h2>
            <form onSubmit={(e) => void submitComplaint(e)} className="space-y-3">
              <FormField id="cmp-prop" label="Property">
                <Select id="cmp-prop" value={cmpProperty} onChange={(e) => setCmpProperty(e.target.value)}>
                  {(data?.properties ?? []).map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </Select>
              </FormField>
              <FormField id="cmp-title" label="Issue title">
                <Input id="cmp-title" required value={cmpTitle} onChange={(e) => setCmpTitle(e.target.value)} placeholder="e.g. Tap leaking in bathroom" />
              </FormField>
              <FormField id="cmp-desc" label="Description">
                <Textarea id="cmp-desc" required value={cmpDesc} onChange={(e) => setCmpDesc(e.target.value)} />
              </FormField>
              <Button type="submit" className="w-full">Raise complaint</Button>
            </form>
          </Card>

          <div className="space-y-3">
            <h2 className="text-base font-bold text-ink">Complaint tracker</h2>
            {(data?.complaints ?? []).map((c) => (
              <Card key={c.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-ink">{c.title}</strong>
                  <Badge tone={c.status === "resolved" ? "success" : "warning"} className="capitalize">
                    {c.status.replace("_", " ")}
                  </Badge>
                </div>
                <p className="text-xs text-muted">{c.propertyTitle}</p>
                <p className="text-sm text-ink">{c.description}</p>
                {c.ownerResponse && (
                  <p className="rounded-control bg-primary-soft px-3 py-2 text-xs text-primary">
                    <strong>Owner reply:</strong> {c.ownerResponse}
                  </p>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
