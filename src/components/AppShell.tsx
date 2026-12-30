"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Building2,
  ClipboardCheck,
  UtensilsCrossed,
  ShoppingBasket,
  BookOpen,
  UserCircle2,
  Shield,
  Languages,
  Menu,
  X,
  Truck,
  KeyRound,
  Scale
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/auth/context";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t, locale, setLocale } = useI18n();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryLinks = [
    { href: "/stays", label: t.nav.stays, icon: Building2 },
    { href: "/mystay", label: t.nav.myStay, icon: ClipboardCheck },
    { href: "/mess", label: t.nav.mess, icon: UtensilsCrossed },
    { href: "/veg", label: t.nav.veg, icon: ShoppingBasket },
    { href: "/books", label: t.nav.books, icon: BookOpen }
  ];

  const roleLinks = [
    { href: "/owner", label: t.nav.owner, icon: KeyRound },
    { href: "/partner", label: t.nav.partner, icon: Truck },
    { href: "/verifier", label: t.nav.verifier, icon: Shield },
    { href: "/admin", label: t.nav.admin, icon: Shield }
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Top money-rule ribbon */}
      <div className="bg-primary px-4 py-1.5 text-center text-xs font-medium text-white">
        {t.noPaymentsRule}
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-control py-1 text-lg font-bold text-primary"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-control bg-primary text-white">
              <Home className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>{t.brand}</span>
          </Link>

          {/* Desktop nav */}
          <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
            {primaryLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex min-h-[40px] items-center gap-1.5 rounded-control px-3 text-sm font-medium transition",
                    isActive(item.href)
                      ? "bg-primary-soft text-primary"
                      : "text-ink hover:bg-canvas"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "bn" : "en")}
              aria-label="Switch language between English and Bengali"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-border bg-surface px-2.5 text-xs font-semibold text-ink hover:bg-canvas"
            >
              <Languages className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{locale === "en" ? "বাংলা" : "EN"}</span>
            </button>

            <Link
              href="/account"
              className={cn(
                "inline-flex min-h-[40px] items-center gap-1.5 rounded-control border px-3 text-xs font-semibold transition",
                isActive("/account")
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-border bg-surface text-ink hover:bg-canvas"
              )}
            >
              <UserCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="max-w-[110px] truncate">
                {user ? user.fullName.split(" ")[0] : t.nav.account}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle role and legal menu"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-control border border-border bg-surface text-ink hover:bg-canvas"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Collapsible role portals & legal bar */}
        {mobileMenuOpen && (
          <div className="border-t border-border bg-surface px-4 py-3">
            <div className="mx-auto max-w-7xl space-y-3">
              <div className="flex flex-wrap gap-2">
                {roleLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "inline-flex min-h-[38px] items-center gap-1.5 rounded-control border px-3 text-xs font-semibold",
                      isActive(item.href)
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-canvas text-ink hover:border-primary/40"
                    )}
                  >
                    <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.label}
                  </Link>
                ))}
                <Link
                  href="/legal"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-border bg-canvas px-3 text-xs font-semibold text-ink hover:border-primary/40"
                >
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.nav.legal}
                </Link>
              </div>
              {user && (
                <p className="text-xs text-muted">
                  Signed in as <strong className="text-ink">{user.fullName}</strong> · Roles:{" "}
                  <span className="capitalize">{user.roles.join(", ")}</span>
                </p>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-6 lg:pb-12">
        {children}
      </main>

      {/* Footer */}
      <footer className="hidden border-t border-border bg-surface py-6 text-xs text-muted lg:block">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4">
          <p>
            <strong className="text-ink">CampusNest</strong> · One college area at a time (Jadavpur University, Kolkata) · No in-app payments
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/owner" className="hover:text-primary">{t.nav.owner}</Link>
            <Link href="/partner" className="hover:text-primary">{t.nav.partner}</Link>
            <Link href="/verifier" className="hover:text-primary">{t.nav.verifier}</Link>
            <Link href="/admin" className="hover:text-primary">{t.nav.admin}</Link>
            <Link href="/legal" className="hover:text-primary">{t.nav.legal}</Link>
          </div>
        </div>
      </footer>

      {/* Mobile bottom nav (44px+ touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-border bg-surface lg:hidden"
      >
        {primaryLinks.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium",
                active ? "text-primary" : "text-muted"
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
