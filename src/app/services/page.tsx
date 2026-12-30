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
  Shield,
  Scale
} from "lucide-react";
import { Card } from "@/components/ui/primitives";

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
    { href: "/verifier", title: "Field Verifier", desc: "In-person visual safety checks", icon: Shield },
    { href: "/admin", title: "Admin Console", desc: "Approvals, reports & audit logs", icon: Shield },
    { href: "/legal", title: "Legal & Rules", desc: "DPDP, FSSAI, grievance officer", icon: Scale }
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-ink">All CampusNest Services</h1>
        <p className="mt-1 text-sm text-muted">
          Quickly jump between student living tools and partner/admin portals.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted">Student Services</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {studentServices.map((s) => (
            <Link key={s.href} href={s.href} className="group block">
              <Card className="flex h-full items-start gap-3.5 transition group-hover:border-primary/45 group-hover:shadow-md">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-primary-soft text-forest group-hover:bg-forest group-hover:text-white">
                  <s.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-ink group-hover:text-primary">{s.title}</h3>
                  <p className="text-xs text-muted">{s.desc}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted">Partner & Admin Portals</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {partnerServices.map((s) => (
            <Link key={s.href} href={s.href} className="group block">
              <Card className="flex h-full items-start gap-3.5 transition group-hover:border-primary/45">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-warning">
                  <s.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-ink group-hover:text-primary">{s.title}</h3>
                  <p className="text-xs text-muted">{s.desc}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
