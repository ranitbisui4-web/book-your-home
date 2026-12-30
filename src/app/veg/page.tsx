"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShoppingBasket, Plus, Minus, Repeat, KeyRound, AlertTriangle, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/auth/context";
import { OrderStatus } from "@/components/OrderStatus";
import { Badge, Button, Card, FormField, Input, Select } from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";
import type { VegOrderStatus } from "@/modules/veg";

interface VegCatalogItem {
  id: string;
  name: string;
  nameBn: string;
  unit: string;
  pricePerUnit: number;
  available: boolean;
}

interface VegOrderView {
  id: string;
  runDate: string;
  status: VegOrderStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  paid: boolean;
  deliveryCode: string;
  outOfStockPref: string;
  isStandingWeekly: boolean;
  items: Array<{ name: string; quantity: number; unit: string; lineTotal: number }>;
  deliveredAt?: string;
}

export default function VegPage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();

  const [priceDate, setPriceDate] = useState("");
  const [items, setItems] = useState<VegCatalogItem[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [orders, setOrders] = useState<VegOrderView[]>([]);
  const [unpaidCount, setUnpaidCount] = useState(0);

  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi">("upi");
  const [outOfStockPref, setOutOfStockPref] = useState<"skip" | "replace">("skip");
  const [isStandingWeekly, setIsStandingWeekly] = useState(false);
  const [linkMess, setLinkMess] = useState(true);
  const [gateNote, setGateNote] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const pRes = await fetch("/api/veg/prices", { cache: "no-store" });
    if (pRes.ok) {
      const pData = (await pRes.json()) as { priceDate: string; items: VegCatalogItem[] };
      setPriceDate(pData.priceDate);
      setItems(pData.items);
    }
    if (user) {
      const oRes = await fetch("/api/veg/orders", { cache: "no-store" });
      if (oRes.ok) {
        const oData = (await oRes.json()) as { orders: VegOrderView[]; unpaidCount: number };
        setOrders(oData.orders);
        setUnpaidCount(oData.unpaidCount);
      }
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const subtotal = Object.entries(cart).reduce((sum, [id, qty]) => {
    const item = items.find((i) => i.id === id);
    return sum + (item ? Math.round(item.pricePerUnit * qty) : 0);
  }, 0);

  const handlePlaceOrder = async () => {
    if (!user) {
      setFeedback({ ok: false, text: "Please sign in first to place a vegetable order." });
      return;
    }
    const orderItems = Object.entries(cart).map(([vegItemId, quantity]) => ({ vegItemId, quantity }));
    if (orderItems.length === 0) return;
    setBusy(true);
    setFeedback(null);
    const res = await fetch("/api/veg/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: orderItems,
        paymentMethod,
        outOfStockPref,
        isStandingWeekly,
        messId: linkMess ? "mess_1" : undefined,
        gateNote
      })
    });
    const out = (await res.json()) as { error?: string; order?: VegOrderView };
    if (res.ok && out.order) {
      setCart({});
      setFeedback({
        ok: true,
        text: `Order placed! Share delivery code ${out.order.deliveryCode} with the partner at the gate.`
      });
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Could not place order." });
    }
    setBusy(false);
  };

  const repeatLastOrder = () => {
    const last = orders[0];
    if (!last) return;
    const nextCart: Record<string, number> = {};
    for (const li of last.items) {
      const cat = items.find((x) => x.name === li.name);
      if (cat) nextCart[cat.id] = li.quantity;
    }
    setCart(nextCart);
    setFeedback({ ok: true, text: "Loaded your previous order into the bag." });
  };

  const cancelOrder = async (id: string) => {
    const res = await fetch(`/api/veg/orders/${id}`, { method: "DELETE" });
    const out = (await res.json()) as { error?: string };
    if (res.ok) {
      setFeedback({ ok: true, text: "Order cancelled." });
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Cannot cancel after 9 pm." });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">{t.veg.title}</h1>
          <p className="mt-1 text-sm text-muted">{t.veg.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="warning">{t.veg.minOrderNote}</Badge>
          <Badge tone="primary">{t.veg.deliveryFeeNote}</Badge>
        </div>
      </div>

      <div className="rounded-card border border-warning/30 bg-accent-soft px-4 py-3 text-xs font-medium text-warning">
        {t.veg.cutoffNote} · FSSAI central licence required before taking live public orders.
      </div>

      {unpaidCount >= 2 && (
        <div className="flex items-center gap-2 rounded-card border border-danger/40 bg-danger-soft p-3 text-sm font-medium text-danger">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          Ordering paused: you have 2 unpaid delivered orders.
        </div>
      )}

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

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Daily Price Board */}
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">
              Today&apos;s market price board {priceDate && `(${priceDate})`}
            </h2>
            {orders.length > 0 && (
              <Button size="sm" variant="secondary" onClick={repeatLastOrder}>
                <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                Repeat last order
              </Button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((item) => {
              const qty = cart[item.id] ?? 0;
              const emoji = item.name.toLowerCase().includes("potato")
                ? "🥔"
                : item.name.toLowerCase().includes("onion")
                ? "🧅"
                : item.name.toLowerCase().includes("tomato")
                ? "🍅"
                : item.name.toLowerCase().includes("spinach")
                ? "🥬"
                : item.name.toLowerCase().includes("brinjal")
                ? "🍆"
                : item.name.toLowerCase().includes("cauliflower")
                ? "🥦"
                : item.name.toLowerCase().includes("chilli")
                ? "🌶️"
                : "🥕";
              return (
                <Card key={item.id} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-primary-soft text-2xl"
                    >
                      {emoji}
                    </span>
                    <div>
                      <p className="font-semibold text-ink">
                        {locale === "bn" ? item.nameBn : item.name}
                      </p>
                      <p className="text-xs text-muted">
                        <strong className="text-primary">{formatINR(item.pricePerUnit)}</strong> / {item.unit} ·{" "}
                        <span className={item.available ? "text-success" : "text-danger"}>
                          {item.available ? "In stock" : "Out of stock"}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.name}`}
                      onClick={() => updateQty(item.id, -1)}
                      className="flex h-10 w-10 items-center justify-center rounded-control border border-border bg-canvas hover:bg-border/40"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="w-6 text-center text-sm font-bold tabular-nums">{qty}</span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.name}`}
                      disabled={!item.available}
                      onClick={() => updateQty(item.id, 1)}
                      className="flex h-10 w-10 items-center justify-center rounded-control bg-primary text-white hover:bg-primary-hover disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Cart Summary */}
        <Card className="h-fit space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <ShoppingBasket className="h-5 w-5 text-primary" aria-hidden="true" />
            Tomorrow morning bag
          </h2>

          <div className="space-y-2 border-y border-border py-3 text-sm">
            {Object.entries(cart).length === 0 ? (
              <p className="text-xs text-muted">Tap + to add vegetables to your bag.</p>
            ) : (
              Object.entries(cart).map(([id, qty]) => {
                const it = items.find((x) => x.id === id);
                if (!it) return null;
                return (
                  <div key={id} className="flex justify-between">
                    <span>
                      {it.name} × {qty} {it.unit}
                    </span>
                    <span className="font-medium tabular-nums">{formatINR(Math.round(it.pricePerUnit * qty))}</span>
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-1 text-sm">
            <div className="flex justify-between text-muted">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Delivery fee (to partner)</span>
              <span className="tabular-nums">{subtotal > 0 ? formatINR(10) : formatINR(0)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-ink">
              <span>Pay at gate (UPI / Cash)</span>
              <span className="tabular-nums text-primary">{formatINR(subtotal > 0 ? subtotal + 10 : 0)}</span>
            </div>
          </div>

          <div className="space-y-3">
            <FormField id="veg-pay" label="Pay partner directly by">
              <Select id="veg-pay" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as "cash" | "upi")}>
                <option value="upi">UPI at delivery</option>
                <option value="cash">Cash at delivery</option>
              </Select>
            </FormField>
            <FormField id="veg-oos" label="If an item is out of stock">
              <Select id="veg-oos" value={outOfStockPref} onChange={(e) => setOutOfStockPref(e.target.value as "skip" | "replace")}>
                <option value="skip">Skip the item</option>
                <option value="replace">Replace with similar</option>
              </Select>
            </FormField>
            <FormField id="veg-note" label="Gate / handover note">
              <Input id="veg-note" value={gateNote} onChange={(e) => setGateNote(e.target.value)} placeholder="Mess gate, phone call on arrival" />
            </FormField>
            <label className="flex items-center gap-2 text-xs text-ink">
              <input type="checkbox" checked={linkMess} onChange={(e) => setLinkMess(e.target.checked)} />
              Auto-add delivered order to Mess Accounts
            </label>
            <label className="flex items-center gap-2 text-xs text-ink">
              <input type="checkbox" checked={isStandingWeekly} onChange={(e) => setIsStandingWeekly(e.target.checked)} />
              Repeat weekly (standing order)
            </label>
          </div>

          <Button
            className="w-full"
            disabled={subtotal < 150 || unpaidCount >= 2}
            loading={busy}
            onClick={() => void handlePlaceOrder()}
          >
            {subtotal < 150 ? `Add ₹${150 - subtotal} more (min ₹150)` : t.veg.placeOrder}
          </Button>
        </Card>
      </div>

      {/* Recent Orders */}
      {user && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-ink">Your orders & delivery codes</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {orders.map((o) => (
              <Card key={o.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <OrderStatus status={o.status} />
                  <span className="text-xs text-muted">For {o.runDate}</span>
                </div>
                <p className="text-sm text-ink">
                  {o.items.map((i) => `${i.name} (${i.quantity} ${i.unit})`).join(", ")}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                  <span className="text-sm font-bold text-ink">
                    {formatINR(o.total)} · {o.paymentMethod.toUpperCase()}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-control bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary">
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Code: {o.deliveryCode}
                  </span>
                </div>
                {o.status === "placed" && (
                  <Button size="sm" variant="ghost" onClick={() => void cancelOrder(o.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                    Cancel before 9 pm
                  </Button>
                )}
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
