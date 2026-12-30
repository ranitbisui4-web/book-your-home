"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Building2,
  LayoutDashboard,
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
  Scale,
  Grid2x2
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/auth/context";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t, locale, setLocale } = useI18n();
  const { user } = useAuth();
  const [roleDrawerOpen, setRoleDrawerOpen] = useState(false);

  const studentNav = [
    { href: "/", label: t.nav.home, icon: Home },
    { href: "/stays", label: t.nav.stays, icon: Building2 },
    { href: "/dashboard", label: locale === "bn" ? "ড্যাশবোর্ড" : "Dashboard", icon: LayoutDashboard },
    { href: "/mystay", label: t.nav.myStay, icon: ClipboardCheck },
    { href: "/mess", label: t.nav.mess, icon: UtensilsCrossed },
    { href: "/veg", label: t.nav.veg, icon: ShoppingBasket },
    { href: "/books", label: t.nav.books, icon: BookOpen }
  ];

  const roleNav = [
    { href: "/owner", label: t.nav.owner, icon: KeyRound },
    { href: "/partner", label: t.nav.partner, icon: Truck },
    { href: "/verifier", label: t.nav.verifier, icon: Shield },
    { href: "/admin", label: t.nav.admin, icon: Shield }
  ];

  // Audit mobile bottom nav: Home, Stays, Services, My Stay, Account
  const mobileBottomNav = [
    { href: "/", label: t.nav.home, icon: Home },
    { href: "/stays", label: t.nav.stays, icon: Building2 },
    { href: "/services", label: locale === "bn" ? "সেবা" : "Services", icon: Grid2x2 },
    { href: "/mystay", label: t.nav.myStay, icon: ClipboardCheck },
    { href: "/account", label: t.nav.account, icon: UserCircle2 }
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Sidebar Navigation (1024px+) */}
      <aside
        aria-label="Sidebar navigation"
        className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-forest text-white lg:flex"
      >
        <div className="flex items-center justify-between px-5 py-5">
          <Link href="/" className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-control bg-accent text-forest">
              <Home className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              {t.brand}
              <span className="text-accent">.</span>
            </span>
          </Link>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/55">
              {locale === "bn" ? "শিক্ষার্থী সেবা" : "Student Marketplace"}
            </p>
            {studentNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex min-h-[42px] items-center gap-3 rounded-control px-3 text-sm font-medium transition",
                    active
                      ? "bg-primary text-white shadow-sm"
                      : "text-white/80 hover:bg-forest-soft hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="space-y-1 border-t border-white/10 pt-4">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/55">
              {locale === "bn" ? "মালিক ও পার্টনার" : "Partner & Admin"}
            </p>
            {roleNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex min-h-[40px] items-center gap-3 rounded-control px-3 text-sm font-medium transition",
                    active
                      ? "bg-primary text-white"
                      : "text-white/75 hover:bg-forest-soft hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <Link
              href="/legal"
              className={cn(
                "flex min-h-[40px] items-center gap-3 rounded-control px-3 text-sm font-medium transition",
                isActive("/legal")
                  ? "bg-primary text-white"
                  : "text-white/75 hover:bg-forest-soft hover:text-white"
              )}
            >
              <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.nav.legal}</span>
            </Link>
          </div>
        </div>

        <div className="border-t border-white/10 p-4">
          <Link
            href="/account"
            className="flex items-center gap-3 rounded-control bg-forest-deep p-2.5 text-left transition hover:bg-forest-soft"
          >
            <UserCircle2 className="h-8 w-8 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {user ? user.fullName : locale === "bn" ? "সাইন ইন করুন" : "Sign in"}
              </p>
              <p className="truncate text-[11px] text-white/65 capitalize">
                {user ? user.roles.join(" · ") : "Student / Owner / Admin"}
              </p>
            </div>
          </Link>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top money-rule ribbon */}
        <div className="bg-forest-deep px-4 py-1.5 text-center text-[11px] font-medium text-white/95 sm:text-xs">
          {t.noPaymentsRule}
        </div>

        {/* Sticky Top Bar (compact on desktop, full brand bar on mobile) */}
        <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 lg:px-8">
            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-bold text-forest lg:hidden"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-control bg-forest text-accent">
                <Home className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>
                {t.brand}
                <span className="text-accent">.</span>
              </span>
            </Link>

            <div className="hidden items-center gap-2 text-xs text-muted lg:flex">
              <span className="inline-block h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              <span>Jadavpur University, Kolkata · Your campus. Your space. Your community.</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLocale(locale === "en" ? "bn" : "en")}
                aria-label="Switch language between English and Bengali"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-border bg-surface px-3 text-xs font-semibold text-ink transition hover:bg-canvas"
              >
                <Languages className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{locale === "en" ? "EN / বাংলা" : "বাংলা / EN"}</span>
              </button>

              <Link
                href="/dashboard"
                className="hidden min-h-[40px] items-center gap-1.5 rounded-control bg-primary-soft px-3 text-xs font-semibold text-primary transition hover:bg-primary/15 sm:inline-flex"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                {locale === "bn" ? "ড্যাশবোর্ড" : "Dashboard"}
              </Link>

              <Link
                href="/account"
                className={cn(
                  "hidden min-h-[40px] items-center gap-1.5 rounded-control border px-3 text-xs font-semibold transition sm:inline-flex lg:hidden",
                  isActive("/account")
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border bg-surface text-ink"
                )}
              >
                <UserCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span className="max-w-[100px] truncate">
                  {user ? user.fullName.split(" ")[0] : t.nav.account}
                </span>
              </Link>

              <button
                type="button"
                onClick={() => setRoleDrawerOpen((v) => !v)}
                aria-label="Toggle role portals menu"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-control border border-border bg-surface text-ink hover:bg-canvas lg:hidden"
              >
                {roleDrawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {roleDrawerOpen && (
            <div className="border-t border-border bg-surface px-4 py-3 lg:hidden">
              <div className="flex flex-wrap gap-2">
                {roleNav.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setRoleDrawerOpen(false)}
                    className={cn(
                      "inline-flex min-h-[38px] items-center gap-1.5 rounded-control border px-3 text-xs font-semibold",
                      isActive(item.href)
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-canvas text-ink"
                    )}
                  >
                    <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.label}
                  </Link>
                ))}
                <Link
                  href="/legal"
                  onClick={() => setRoleDrawerOpen(false)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-border bg-canvas px-3 text-xs font-semibold text-ink"
                >
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.nav.legal}
                </Link>
              </div>
            </div>
          )}
        </header>

        {/* Main Content Area (controlled max-width on 1440px+ screens) */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-24 pt-5 lg:px-8 lg:pb-12 lg:pt-6">
          {children}
        </main>

        {/* Desktop Footer */}
        <footer className="hidden border-t border-border bg-surface py-5 text-xs text-muted lg:block">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-8">
            <p>
              <strong className="text-forest">CampusNest</strong> · Your campus. Your space. Your community. · No in-app payments
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/stays" className="hover:text-primary">{t.nav.stays}</Link>
              <Link href="/dashboard" className="hover:text-primary">Dashboard</Link>
              <Link href="/owner" className="hover:text-primary">{t.nav.owner}</Link>
              <Link href="/admin" className="hover:text-primary">{t.nav.admin}</Link>
              <Link href="/legal" className="hover:text-primary">{t.nav.legal}</Link>
            </div>
          </div>
        </footer>

        {/* Mobile Bottom Nav (Home, Stays, Services, My Stay, Account) */}
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-border bg-surface/98 backdrop-blur lg:hidden"
        >
          {mobileBottomNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition",
                  active ? "text-primary" : "text-muted"
                )}
              >
                <Icon
                  className={cn("h-5 w-5", active && "text-forest")}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
