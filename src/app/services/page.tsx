import React from "react";
import Link from "next/link";
import {
  Building2,
  LayoutDashboard,
  ClipboardCheck,
  UtensilsCrossed,
  ShoppingBasket,
  BookOpen,
  KeyRound,
  Truck,
  ShieldCheck,
  Shield,
  Scale
} from "lucide-react";

export default function ServicesHubPage() {
  const studentServices = [
    { href: "/stays", title: "PG & Mess Search", desc: "True monthly cost & L0–L3 trust", icon: Building2 },
    { href: "/dashboard", title: "Student Dashboard", desc: "Rent, mess, veg & books overview", icon: LayoutDashboard },
    { href: "/mystay", title: "My Stay", desc: "Move-in photos, UPI receipts & complaints", icon: ClipboardCheck },
    { href: "/mess", title: "Mess Manager", desc: "Meal count (10 pm cutoff) & dues", icon: UtensilsCrossed },
    { href: "/veg", title: "Fresh Market", desc: "Daily prices, 9 pm cutoff, 7–9 am delivery", icon: ShoppingBasket },
    { href: "/books", title: "Book Exchange", desc: "Original books, ISBN scan, MRP cap", icon: BookOpen }
  ];

  const partnerServices = [
    { href: "/owner", title: "Owner Portal", desc: "Listings, vacancy & bed holds", icon: KeyRound },
    { href: "/partner", title: "Delivery Partner", desc: "Combined shopping & bag list", icon: Truck },
    { href: "/verifier", title: "Field Verifier", desc: "In-person visual safety checks", icon: ShieldCheck },
    { href: "/admin", title: "Admin Console", desc: "Approvals, reports & audit logs", icon: Shield },
    { href: "/legal", title: "Legal & Rules", desc: "DPDP, FSSAI, grievance officer", icon: Scale }
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          All CampusNest services
        </h1>
        <p className="mt-1 text-sm text-muted">
          Practical tools for student living, plus separate partner and admin portals.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Student Services
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {studentServices.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="group flex items-start gap-3.5 rounded-card border border-border bg-canvas p-4 transition hover:border-primary/40 hover:bg-surface"
            >
              <s.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-ink group-hover:text-primary">{s.title}</h3>
                <p className="mt-0.5 text-xs text-muted">{s.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-3 border-t border-border pt-6">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Partner & Admin Portals
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {partnerServices.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="group flex items-start gap-3.5 rounded-card border border-border bg-surface p-4 transition hover:border-primary/40"
            >
              <s.icon className="mt-0.5 h-5 w-5 shrink-0 text-ink group-hover:text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-ink group-hover:text-primary">{s.title}</h3>
                <p className="mt-0.5 text-xs text-muted">{s.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
