import React from "react";
import Link from "next/link";
import {
  Building2,
  Receipt,
  UtensilsCrossed,
  ShoppingBasket,
  BookOpen,
  Bell,
  ArrowRight,
  KeyRound,
  AlertCircle
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { getDashboardSnapshot } from "@/lib/store/queries";
import { TrustBadge } from "@/components/TrustBadge";
import { OrderStatus } from "@/components/OrderStatus";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";
import type { VegOrderStatus } from "@/modules/veg";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const snap = getDashboardSnapshot(user?.id ?? null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-[18px] bg-forest p-6 text-white">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Unified Student Dashboard
          </p>
          <h1 className="text-2xl font-bold sm:text-3xl">
            {user ? `Welcome back, ${user.fullName.split(" ")[0]}` : "Your CampusNest overview"}
          </h1>
          <p className="text-sm text-white/80">
            Accommodation, rent due date, mess dues, vegetable orders, books, and alerts in one place.
          </p>
        </div>
        {!user && (
          <Link href="/account">
            <Button variant="accent" size="sm">
              Sign in / switch role
            </Button>
          </Link>
        )}
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
            Current accommodation
          </p>
          <p className="text-base font-bold text-ink">
            {snap.currentStay?.title ?? "No stay linked"}
          </p>
          {snap.currentStay && <TrustBadge level={snap.currentStay.trustLevel} />}
        </Card>

        <Card className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Receipt className="h-4 w-4 text-primary" aria-hidden="true" />
            Next rent due
          </p>
          <p className="text-lg font-bold text-ink">{snap.nextRentDueDate}</p>
          <p className="text-xs text-muted">
            {snap.pendingReceiptsCount > 0
              ? `${snap.pendingReceiptsCount} receipt pending owner confirmation`
              : "All logged receipts confirmed"}
          </p>
        </Card>

        <Card className="space-y-2 border-primary/25 bg-primary-soft/60">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
            Monthly mess dues ({snap.mess.monthKey})
          </p>
          <p className="text-2xl font-bold tabular-nums text-forest">
            {formatINR(snap.mess.myDues)}
          </p>
          <p className="text-xs text-muted">
            {snap.mess.myMeals} meals · Rate {formatINR(snap.mess.mealRate)}/meal
          </p>
        </Card>

        <Card className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <AlertCircle className="h-4 w-4 text-warning" aria-hidden="true" />
            Open items
          </p>
          <p className="text-base font-bold text-ink">
            {snap.vegOrders.length} veg · {snap.bookEnquiries.length} books
          </p>
          <p className="text-xs text-muted">
            {snap.openComplaintsCount} open complaint · {snap.wantedBooksCount} wanted alert
          </p>
        </Card>
      </div>

      {/* Main Two-Column Feed */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Vegetable Orders */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <ShoppingBasket className="h-4 w-4 text-primary" aria-hidden="true" />
              Pending vegetable orders
            </h2>
            <Link href="/veg" className="text-xs font-semibold text-primary hover:underline">
              Open market →
            </Link>
          </div>
          {snap.vegOrders.length === 0 ? (
            <p className="text-sm text-muted">No vegetable orders yet. Order before 9 pm for 7–9 am delivery.</p>
          ) : (
            <div className="space-y-2.5">
              {snap.vegOrders.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-canvas p-3"
                >
                  <div className="space-y-1">
                    <OrderStatus status={o.status as VegOrderStatus} />
                    <p className="text-xs text-muted">
                      For {o.runDate} · <strong className="text-ink">{formatINR(o.total)}</strong>
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-control bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary">
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Code {o.deliveryCode}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Book Enquiries & Listings */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
              Book enquiries & reservations
            </h2>
            <Link href="/books" className="text-xs font-semibold text-primary hover:underline">
              Browse books →
            </Link>
          </div>
          {snap.bookEnquiries.length === 0 ? (
            <p className="text-sm text-muted">No active book reservations or listings.</p>
          ) : (
            <div className="space-y-2.5">
              {snap.bookEnquiries.map((b) => (
                <Link
                  key={b.id}
                  href={`/books/${b.id}`}
                  className="flex items-center justify-between gap-3 rounded-control border border-border bg-canvas p-3 transition hover:border-primary/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{b.title}</p>
                    <p className="text-xs text-muted">
                      {b.isFree ? "Free" : formatINR(b.askingPrice)}
                      {b.reservedByName ? ` · Reserved by ${b.reservedByName}` : ""}
                    </p>
                  </div>
                  <Badge tone={b.status === "reserved" ? "warning" : "primary"}>
                    {b.status.replace("_", " ")}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Notifications & Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-3 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
            Recent notifications & activity
          </h2>
          <div className="divide-y divide-border text-sm">
            {snap.notifications.map((n) => (
              <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-ink">
                  <strong className="font-semibold">{n.action.replace(/_/g, " ")}</strong>{" "}
                  <span className="text-xs text-muted">by {n.actorName}</span>
                </span>
                <span className="text-xs text-muted">
                  {new Date(n.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-2.5">
          <h2 className="text-base font-bold text-ink">Quick actions</h2>
          {[
            { href: "/stays", label: "Explore checked stays" },
            { href: "/mystay", label: "Log rent receipt / complaint" },
            { href: "/mess", label: "Mark tomorrow’s meals" },
            { href: "/veg", label: "Order morning vegetables" },
            { href: "/books", label: "List or reserve a textbook" }
          ].map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className="flex min-h-[42px] items-center justify-between rounded-control border border-border bg-canvas px-3 text-sm font-medium text-ink transition hover:border-primary/40 hover:text-primary"
            >
              <span>{a.label}</span>
              <ArrowRight className="h-4 w-4 text-primary" aria-hidden="true" />
            </Link>
          ))}
        </Card>
      </div>
    </div>
  );
}
