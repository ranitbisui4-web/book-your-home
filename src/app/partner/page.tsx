"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Truck, ShoppingBag, KeyRound, AlertTriangle } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { OrderStatus } from "@/components/OrderStatus";
import { Badge, Button, Card, FormField, Input, Select } from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";
import type { VegOrderStatus } from "@/modules/veg";

interface RunData {
  shoppingList: Array<{
    vegItemId: string;
    name: string;
    unit: string;
    totalQty: number;
    boardPrice: number;
  }>;
  bags: Array<{
    id: string;
    studentName: string;
    status: VegOrderStatus;
    gateNote: string;
    paymentMethod: string;
    total: number;
    deliveryFee: number;
    paid: boolean;
    outOfStockPref: string;
    items: Array<{ name: string; quantity: number; unit: string }>;
  }>;
  pilotGuarantee: number;
  totalFeesEarned: number;
  topUpNeeded: number;
}

export default function PartnerPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<RunData | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // >15% market price alert check
  const [checkItemId, setCheckItemId] = useState("");
  const [actualPrice, setActualPrice] = useState("");
  const [priceCheckMsg, setPriceCheckMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/veg/run", { cache: "no-store" });
    if (res.ok) {
      const d = (await res.json()) as RunData;
      setData(d);
      if (!checkItemId && d.shoppingList[0]) {
        setCheckItemId(d.shoppingList[0].vegItemId);
      }
    }
  }, [checkItemId]);

  useEffect(() => {
    if (user && (user.roles.includes("delivery_partner") || user.roles.includes("admin"))) {
      void load();
    }
  }, [user, load]);

  if (authLoading) return <p className="py-12 text-center text-sm text-muted">Loading...</p>;
  if (!user || (!user.roles.includes("delivery_partner") && !user.roles.includes("admin"))) {
    return (
      <Card className="mx-auto max-w-md space-y-3 py-10 text-center">
        <Truck className="mx-auto h-8 w-8 text-primary" aria-hidden="true" />
        <h1 className="text-xl font-bold text-ink">Delivery Partner portal</h1>
        <p className="text-sm text-muted">
          Switch to the demo delivery partner account (Bikash Mondal) or admin to view the combined morning shopping list and confirm deliveries by code.
        </p>
        <Link href="/account"><Button>Go to Account</Button></Link>
      </Card>
    );
  }

  const confirmDelivery = async (orderId: string) => {
    const code = codes[orderId] ?? "";
    const res = await fetch(`/api/veg/orders/${orderId}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliveryCode: code, markPaid: true })
    });
    const out = (await res.json()) as { error?: string; linkedExpense?: unknown };
    if (res.ok) {
      setFeedback({
        ok: true,
        text: `Delivery confirmed!${out.linkedExpense ? " Auto-added to Mess Accounts." : ""}`
      });
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Delivery confirmation failed." });
    }
  };

  const runPriceCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/veg/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vegItemId: checkItemId, actualMarketPrice: Number(actualPrice) })
    });
    const out = (await res.json()) as { message?: string };
    setPriceCheckMsg(out.message ?? "");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Morning Delivery Run</h1>
        <p className="text-sm text-muted">
          Buy once from the local market, pack per student bag, and confirm delivery at the gate using the student&apos;s 4-digit code.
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

      {data && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <p className="text-xs text-muted">Delivery fees earned (₹10/bag)</p>
            <p className="text-2xl font-bold text-ink">{formatINR(data.totalFeesEarned)}</p>
          </Card>
          <Card>
            <p className="text-xs text-muted">Pilot guarantee per round</p>
            <p className="text-2xl font-bold text-primary">{formatINR(data.pilotGuarantee)}</p>
          </Card>
          <Card>
            <p className="text-xs text-muted">Pilot top-up due</p>
            <p className="text-2xl font-bold text-warning">{formatINR(data.topUpNeeded)}</p>
          </Card>
        </div>
      )}

      {/* Combined shopping list */}
      <Card className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <ShoppingBag className="h-4 w-4 text-primary" aria-hidden="true" />
          One combined shopping list
        </h2>
        {(data?.shoppingList ?? []).length === 0 ? (
          <p className="text-sm text-muted">No pending items to buy.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-muted">
              <tr>
                <th className="py-2">Item</th>
                <th className="py-2 text-right">Total quantity</th>
                <th className="py-2 text-right">Board price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data?.shoppingList.map((item) => (
                <tr key={item.vegItemId}>
                  <td className="py-2 font-medium text-ink">{item.name}</td>
                  <td className="py-2 text-right font-bold tabular-nums text-primary">
                    {item.totalQty} {item.unit}
                  </td>
                  <td className="py-2 text-right tabular-nums text-muted">
                    {formatINR(item.boardPrice)}/{item.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {/* >15% Market Price Check */}
      {(data?.shoppingList ?? []).length > 0 && (
        <Card className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
            Check market price (&gt;15% rule)
          </h2>
          <form onSubmit={(e) => void runPriceCheck(e)} className="grid gap-3 sm:grid-cols-3">
            <FormField id="pc-item" label="Item">
              <Select id="pc-item" value={checkItemId} onChange={(e) => setCheckItemId(e.target.value)}>
                {data?.shoppingList.map((it) => (
                  <option key={it.vegItemId} value={it.vegItemId}>
                    {it.name} (Board ₹{it.boardPrice})
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField id="pc-price" label="Actual market price (₹)">
              <Input id="pc-price" type="number" required value={actualPrice} onChange={(e) => setActualPrice(e.target.value)} />
            </FormField>
            <div className="flex items-end">
              <Button type="submit" variant="secondary" className="w-full">Check price</Button>
            </div>
          </form>
          {priceCheckMsg && <p className="text-xs font-semibold text-warning">{priceCheckMsg}</p>}
        </Card>
      )}

      {/* Individual Bags & Delivery Code Confirmation */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">Bag list & gate handover (code required)</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {data?.bags.map((bag) => (
            <Card key={bag.id} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-ink">{bag.studentName}</strong>
                <OrderStatus status={bag.status} />
              </div>
              <p className="text-xs text-muted">
                {bag.items.map((i) => `${i.name} × ${i.quantity} ${i.unit}`).join(", ")}
              </p>
              <p className="text-xs text-muted">
                Note: {bag.gateNote} · Out-of-stock: <strong>{bag.outOfStockPref}</strong>
              </p>
              <div className="flex items-center justify-between text-sm font-semibold">
                <span>Collect ({bag.paymentMethod.toUpperCase()})</span>
                <span className="text-primary">{formatINR(bag.total)}</span>
              </div>
              {bag.status !== "delivered" && (
                <div className="flex gap-2 border-t border-border pt-2">
                  <Input
                    placeholder="4-digit code"
                    aria-label={`Delivery code for ${bag.studentName}`}
                    value={codes[bag.id] ?? ""}
                    onChange={(e) => setCodes((prev) => ({ ...prev, [bag.id]: e.target.value }))}
                  />
                  <Button onClick={() => void confirmDelivery(bag.id)}>
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    Confirm
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
