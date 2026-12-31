"use client";

import React, { useCallback, useEffect, useState } from "react";
import { UtensilsCrossed, Lock, Plus, Calculator } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/auth/context";
import { Badge, Button, Card, FormField, Input } from "@/components/ui/primitives";
import { addDaysDateKey, formatINR, getISTParts } from "@/lib/utils";
import type { MessStatement } from "@/modules/mess";

interface MessResponse {
  group: { id: string; name: string; activeMonth: string; managerId: string; fixedCostMonthly: number };
  managerName: string;
  statement: MessStatement;
  expenses: Array<{
    id: string;
    paidByName: string;
    amount: number;
    description: string;
    source: string;
    expenseDate: string;
  }>;
}

export default function MessPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [data, setData] = useState<MessResponse | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const tomorrowKey = addDaysDateKey(getISTParts().dateKey, 1);
  const [mealDate, setMealDate] = useState(tomorrowKey);
  const [breakfast, setBreakfast] = useState("1");
  const [lunch, setLunch] = useState("1");
  const [dinner, setDinner] = useState("1");

  const [expAmount, setExpAmount] = useState("");
  const [expDesc, setExpDesc] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/mess", { cache: "no-store" });
    if (res.ok) {
      setAuthNotice(null);
      setData((await res.json()) as MessResponse);
    } else if (res.status === 401 || res.status === 403) {
      setData(null);
      setAuthNotice(
        res.status === 401
          ? "Sign in to view your mess meals, market expenses, and dues."
          : "Only members of this mess group can view its accounts."
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMarkMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !data) {
      setFeedback({ ok: false, text: "Please sign in first to mark meals." });
      return;
    }
    const res = await fetch("/api/mess/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messId: data.group.id,
        memberId: user.id,
        mealDate,
        breakfast: Number(breakfast),
        lunch: Number(lunch),
        dinner: Number(dinner)
      })
    });
    const out = (await res.json()) as { error?: string };
    if (res.ok) {
      setFeedback({ ok: true, text: `Meals saved for ${mealDate}.` });
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Could not save meal mark." });
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !data) {
      setFeedback({ ok: false, text: "Please sign in first to log market spending." });
      return;
    }
    const res = await fetch("/api/mess/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messId: data.group.id,
        amount: Number(expAmount),
        description: expDesc
      })
    });
    const out = (await res.json()) as { error?: string };
    if (res.ok) {
      setFeedback({ ok: true, text: "Market expense added to monthly pool." });
      setExpAmount("");
      setExpDesc("");
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Failed to add expense." });
    }
  };

  const handleCloseMonth = async () => {
    if (!data) return;
    const res = await fetch("/api/mess/close", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messId: data.group.id, monthKey: data.group.activeMonth })
    });
    const out = (await res.json()) as { error?: string };
    if (res.ok) {
      setFeedback({ ok: true, text: "Month closed, dues locked, and mess manager rotated!" });
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Only the mess manager or admin can close the month." });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">{t.mess.title}</h1>
          <p className="mt-1 text-sm text-muted">{t.mess.subtitle}</p>
        </div>
        {data && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary">{data.group.name}</Badge>
            <Badge tone="neutral">Manager: {data.managerName}</Badge>
            {data.statement.locked && (
              <Badge tone="warning">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Locked
              </Badge>
            )}
          </div>
        )}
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

      {authNotice && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-primary/30 bg-primary-soft/30">
          <p className="text-sm font-medium text-ink">{authNotice}</p>
          <a
            href="/account"
            className="inline-flex min-h-[40px] items-center rounded-control bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
          >
            Go to Account
          </a>
        </Card>
      )}

      {/* Live Formula Summary Cards */}
      {data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-xs font-medium text-muted">Total market spending</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
              {formatINR(data.statement.totalSpending)}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium text-muted">Total meals</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
              {data.statement.totalMeals}
            </p>
          </Card>
          <Card className="border-primary/30 bg-primary-soft">
            <p className="text-xs font-medium text-primary">Meal rate ({t.mess.mealRateFormula})</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-primary">
              {formatINR(data.statement.mealRate)}
              <span className="text-xs font-normal text-muted">/meal</span>
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium text-muted">Fixed share per member</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
              {formatINR(data.statement.fixedCostPerMember)}
            </p>
          </Card>
        </div>
      )}

      {/* Forms */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <UtensilsCrossed className="h-4 w-4 text-primary" aria-hidden="true" />
            Mark daily meals
          </h2>
          <p className="rounded-control border border-border bg-surface px-3 py-2 text-xs font-medium text-ink">
            {t.mess.cutoffNote}
          </p>
          <form onSubmit={(e) => void handleMarkMeal(e)} className="space-y-3">
            <FormField id="meal-date" label="Date">
              <Input id="meal-date" type="date" value={mealDate} onChange={(e) => setMealDate(e.target.value)} />
            </FormField>
            <div className="grid grid-cols-3 gap-3">
              <FormField id="m-bf" label="Breakfast">
                <Input id="m-bf" type="number" step="0.5" min="0" max="5" value={breakfast} onChange={(e) => setBreakfast(e.target.value)} />
              </FormField>
              <FormField id="m-ln" label="Lunch">
                <Input id="m-ln" type="number" step="0.5" min="0" max="5" value={lunch} onChange={(e) => setLunch(e.target.value)} />
              </FormField>
              <FormField id="m-dn" label="Dinner">
                <Input id="m-dn" type="number" step="0.5" min="0" max="5" value={dinner} onChange={(e) => setDinner(e.target.value)} />
              </FormField>
            </div>
            <Button type="submit" className="w-full" disabled={data?.statement.locked}>
              Save meal mark
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
            Add market spending
          </h2>
          <p className="text-xs text-muted">
            Delivered CampusNest vegetable orders linked to this mess are added here automatically.
          </p>
          <form onSubmit={(e) => void handleAddExpense(e)} className="space-y-3">
            <FormField id="exp-amt" label="Amount spent (₹)">
              <Input id="exp-amt" type="number" required value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="e.g. 650" />
            </FormField>
            <FormField id="exp-desc" label="Items bought">
              <Input id="exp-desc" required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="e.g. Fish, eggs, potato from 8B Bazar" />
            </FormField>
            <Button type="submit" className="w-full" disabled={data?.statement.locked}>
              Add market bill
            </Button>
          </form>
        </Card>
      </div>

      {/* Month-end statement */}
      {data && (
        <Card className="space-y-4 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                <Calculator className="h-4 w-4 text-primary" aria-hidden="true" />
                One-tap month statement ({data.statement.monthKey})
              </h2>
              <p className="text-xs text-muted">
                Dues = (meals × meal rate) + fixed share − already spent for the mess. Month locks on the 3rd of next month.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={data.statement.locked}
              onClick={() => void handleCloseMonth()}
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              {t.mess.closeMonth}
            </Button>
          </div>

          {/* Mobile readable summary cards */}
          <div className="grid gap-3 md:hidden">
            {data.statement.members.map((m) => (
              <div
                key={m.memberId}
                className="rounded-control border border-border bg-surface p-3.5 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-ink">{m.name}</strong>
                  <span
                    className={`font-bold tabular-nums ${
                      m.dues > 0 ? "text-danger" : "text-primary"
                    }`}
                  >
                    {m.dues > 0 ? `Owes ${formatINR(m.dues)}` : `Gets ${formatINR(Math.abs(m.dues))}`}
                  </span>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted">
                  <div>Meals: <strong className="text-ink tabular-nums">{m.meals}</strong></div>
                  <div>Meal cost: <strong className="text-ink tabular-nums">{formatINR(m.mealCost)}</strong></div>
                  <div>Fixed share: <strong className="text-ink tabular-nums">{formatINR(m.fixedShare)}</strong></div>
                  <div>Spent: <strong className="text-primary tabular-nums">−{formatINR(m.alreadySpent)}</strong></div>
                </dl>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="border-b border-border bg-surface text-left text-xs uppercase text-muted">
                <tr>
                  <th className="px-3 py-2.5">Member</th>
                  <th className="px-3 py-2.5 text-right">Meals</th>
                  <th className="px-3 py-2.5 text-right">Meal cost</th>
                  <th className="px-3 py-2.5 text-right">Fixed share</th>
                  <th className="px-3 py-2.5 text-right">Already spent</th>
                  <th className="px-3 py-2.5 text-right">Final dues</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.statement.members.map((m) => (
                  <tr key={m.memberId}>
                    <td className="px-3 py-2.5 font-medium text-ink">{m.name}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{m.meals}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(m.mealCost)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(m.fixedShare)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-primary">−{formatINR(m.alreadySpent)}</td>
                    <td
                      className={`px-3 py-2.5 text-right font-bold tabular-nums ${
                        m.dues > 0 ? "text-danger" : "text-primary"
                      }`}
                    >
                      {m.dues > 0 ? `Owes ${formatINR(m.dues)}` : `Gets ${formatINR(Math.abs(m.dues))}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Expenses Ledger */}
      {data && (
        <Card className="space-y-3">
          <h2 className="text-base font-bold text-ink">Market spending ledger</h2>
          <div className="divide-y divide-border">
            {data.expenses.map((exp) => (
              <div key={exp.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-medium text-ink">{exp.description}</p>
                  <p className="text-xs text-muted">
                    Paid by {exp.paidByName} · {exp.expenseDate}
                    {exp.source === "veg_order" && " · Auto-linked from Veg Order"}
                  </p>
                </div>
                <span className="font-bold tabular-nums text-ink">{formatINR(exp.amount)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
