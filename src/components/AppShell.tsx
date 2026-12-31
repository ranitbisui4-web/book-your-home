"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Search,
  Grid2x2,
  Heart,
  UserCircle2,
  KeyRound,
  Truck,
  ShieldCheck,
  Shield,
  Scale,
  Languages,
  Menu,
  X,
  ArrowLeft,
  LayoutDashboard,
  ClipboardCheck,
  UtensilsCrossed,
  ShoppingBasket,
  BookOpen
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/auth/context";
import { cn } from "@/lib/utils";

const PORTAL_PREFIXES = ["/owner", "/partner", "/verifier", "/admin"];

function isPortalPath(pathname: string): boolean {
  return PORTAL_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t, locale, setLocale } = useI18n();
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const inPortal = isPortalPath(pathname);
  const isStayDetail = pathname.startsWith("/stays/") && pathname !== "/stays/compare";

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const roleLinks = [
    { href: "/owner", label: t.nav.owner, icon: KeyRound },
    { href: "/partner", label: t.nav.partner, icon: Truck },
    { href: "/verifier", label: t.nav.verifier, icon: ShieldCheck },
    { href: "/admin", label: t.nav.admin, icon: Shield }
  ];

  // Role & Admin Shell (sidebar on desktop, collapsible drawer on tablet/mobile)
  if (inPortal) {
    return (
      <div className="flex min-h-screen bg-surface text-ink">
        {/* Desktop Role Sidebar (1024px+) */}
        <aside
          aria-label="Portal navigation"
          className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-canvas lg:flex"
        >
          <div className="border-b border-border px-5 py-4">
            <Link href="/" className="text-lg font-bold tracking-tight text-ink">
              Campus<span className="text-primary">Nest</span>
            </Link>
            <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-muted">
              Management Portal
            </p>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {roleLinks.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex min-h-[42px] items-center gap-2.5 rounded-control px-3 text-sm font-medium transition",
                    active
                      ? "bg-primary text-white"
                      : "text-ink hover:bg-surface"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <div className="my-3 border-t border-border pt-3">
              <Link
                href="/"
                className="flex min-h-[40px] items-center gap-2.5 rounded-control px-3 text-sm text-muted hover:bg-surface hover:text-ink"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Student site</span>
              </Link>
              <Link
                href="/legal"
                className="flex min-h-[40px] items-center gap-2.5 rounded-control px-3 text-sm text-muted hover:bg-surface hover:text-ink"
              >
                <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.nav.legal}</span>
              </Link>
            </div>
          </nav>

          <div className="border-t border-border p-3">
            <Link
              href="/account"
              className="flex items-center gap-2.5 rounded-control p-2 text-left transition hover:bg-surface"
            >
              <UserCircle2 className="h-7 w-7 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">
                  {user ? user.fullName : "Sign in"}
                </p>
                <p className="truncate text-[11px] capitalize text-muted">
                  {user ? user.roles.join(" · ") : "Switch role"}
                </p>
              </div>
            </Link>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 border-b border-border bg-canvas">
            <div className="flex min-h-[60px] items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open portal navigation"
                  aria-expanded={drawerOpen}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-control border border-border bg-canvas text-ink lg:hidden"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link href="/" className="text-base font-bold text-ink lg:hidden">
                  Campus<span className="text-primary">Nest</span>
                </Link>
                <span className="hidden text-xs text-muted lg:inline">
                  {t.noPaymentsRule}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLocale(locale === "en" ? "bn" : "en")}
                  aria-label="Switch language between English and Bengali"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-border bg-canvas px-2.5 text-xs font-medium text-ink hover:bg-surface"
                >
                  <Languages className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>{locale === "en" ? "বাংলা" : "EN"}</span>
                </button>
                <Link
                  href="/account"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-border bg-canvas px-2.5 text-xs font-medium text-ink hover:bg-surface"
                >
                  <UserCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span className="hidden max-w-[96px] truncate sm:inline">
                    {user ? user.fullName.split(" ")[0] : "Account"}
                  </span>
                </Link>
              </div>
            </div>
          </header>

          {/* Tablet/Mobile Slide-Over Portal Drawer */}
          {drawerOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="fixed inset-0 bg-ink/40"
                aria-hidden="true"
                onClick={() => setDrawerOpen(false)}
              />
              <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-canvas p-4 shadow-xl">
                <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
                  <span className="text-base font-bold text-ink">
                    Campus<span className="text-primary">Nest</span> Portals
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close portal navigation"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-control border border-border"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <nav className="space-y-1">
                  {roleLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setDrawerOpen(false)}
                        className={cn(
                          "flex min-h-[44px] items-center gap-2.5 rounded-control px-3 text-sm font-medium",
                          isActive(item.href) ? "bg-primary text-white" : "text-ink hover:bg-surface"
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {item.label}
                      </Link>
                    );
                  })}
                  <div className="my-3 border-t border-border pt-3">
                    <Link
                      href="/"
                      onClick={() => setDrawerOpen(false)}
                      className="flex min-h-[44px] items-center gap-2.5 rounded-control px-3 text-sm text-muted hover:bg-surface hover:text-ink"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Back to student marketplace
                    </Link>
                    <Link
                      href="/legal"
                      onClick={() => setDrawerOpen(false)}
                      className="flex min-h-[44px] items-center gap-2.5 rounded-control px-3 text-sm text-muted hover:bg-surface hover:text-ink"
                    >
                      <Scale className="h-4 w-4" aria-hidden="true" />
                      {t.nav.legal}
                    </Link>
                  </div>
                </nav>
              </div>
            </div>
          )}

          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    );
  }

  // Student-Facing Marketplace Shell (Horizontal desktop header + mobile bottom bar)
  const mobileBottomNav = [
    { href: "/", label: locale === "bn" ? "হোম" : "Home", icon: Home, match: pathname === "/" },
    {
      href: "/stays",
      label: locale === "bn" ? "খুঁজুন" : "Explore",
      icon: Search,
      match: pathname.startsWith("/stays")
    },
    {
      href: "/services",
      label: locale === "bn" ? "সেবা" : "Services",
      icon: Grid2x2,
      match:
        pathname.startsWith("/services") ||
        pathname.startsWith("/dashboard") ||
        pathname.startsWith("/mystay") ||
        pathname.startsWith("/mess") ||
        pathname.startsWith("/veg") ||
        pathname.startsWith("/books")
    },
    {
      href: "/stays?saved=1",
      label: locale === "bn" ? "সংরক্ষিত" : "Saved",
      icon: Heart,
      match: false
    },
    {
      href: "/account",
      label: locale === "bn" ? "অ্যাকাউন্ট" : "Account",
      icon: UserCircle2,
      match: pathname.startsWith("/account")
    }
  ];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Crisp Horizontal Header (PDF Page 6: CampusNest | Find a stay · Services · How it works | Sign in) */}
      <header className="sticky top-0 z-40 border-b border-border bg-canvas/95 backdrop-blur">
        <div className="cn-container flex min-h-[64px] items-center justify-between gap-3">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-ink sm:text-xl"
          >
            <span>
              Campus<span className="text-primary">Nest</span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
            <Link
              href="/stays"
              className={cn(
                "text-sm font-medium transition hover:text-primary",
                isActive("/stays") ? "text-primary" : "text-ink"
              )}
            >
              {locale === "bn" ? "বাসা খুঁজুন" : "Find a stay"}
            </Link>
            <Link
              href="/services"
              className={cn(
                "text-sm font-medium transition hover:text-primary",
                isActive("/services") || isActive("/dashboard") ? "text-primary" : "text-ink"
              )}
            >
              {locale === "bn" ? "সেবা" : "Services"}
            </Link>
            <Link
              href="/#how-it-works"
              className="text-sm font-medium text-ink transition hover:text-primary"
            >
              {locale === "bn" ? "কীভাবে কাজ করে" : "How it works"}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "bn" : "en")}
              aria-label="Switch language between English and Bengali"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-control border border-border bg-canvas px-2.5 text-xs font-medium text-ink transition hover:bg-surface"
            >
              <Languages className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{locale === "en" ? "বাংলা" : "EN"}</span>
            </button>

            <Link
              href="/account"
              className="hidden min-h-[40px] items-center gap-1.5 rounded-control bg-primary-soft px-3.5 text-xs font-semibold text-primary transition hover:bg-primary hover:text-white lg:inline-flex"
            >
              {user ? user.fullName.split(" ")[0] : locale === "bn" ? "সাইন ইন" : "Sign in"}
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={drawerOpen}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-control border border-border bg-canvas text-ink hover:bg-surface lg:hidden"
            >
              {drawerOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {drawerOpen && (
          <div className="border-t border-border bg-canvas px-4 py-4 lg:hidden">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
                  { href: "/mystay", label: "My Stay", icon: ClipboardCheck },
                  { href: "/mess", label: "Mess", icon: UtensilsCrossed },
                  { href: "/veg", label: "Vegetables", icon: ShoppingBasket },
                  { href: "/books", label: "Books", icon: BookOpen },
                  { href: "/legal", label: "Legal & Rules", icon: Scale }
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className="flex min-h-[42px] items-center gap-2 rounded-control border border-border bg-surface px-3 text-xs font-medium text-ink"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
              <div className="border-t border-border pt-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Partner & Admin
                </p>
                <div className="flex flex-wrap gap-2">
                  {roleLinks.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-border bg-canvas px-3 text-xs font-medium text-ink"
                    >
                      <item.icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main
        className={cn(
          "cn-container flex-1 pt-5 sm:pt-7 lg:pb-14",
          isStayDetail ? "pb-28" : "pb-24"
        )}
      >
        {children}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="hidden border-t border-border bg-surface py-8 text-xs text-muted lg:block">
        <div className="cn-container flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold text-ink">
              Campus<span className="text-primary">Nest</span>
            </p>
            <p>{t.noPaymentsRule}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/stays" className="hover:text-primary">Find a stay</Link>
            <Link href="/services" className="hover:text-primary">Services</Link>
            <Link href="/dashboard" className="hover:text-primary">Dashboard</Link>
            <Link href="/owner" className="hover:text-primary">Owner</Link>
            <Link href="/partner" className="hover:text-primary">Delivery</Link>
            <Link href="/verifier" className="hover:text-primary">Verifier</Link>
            <Link href="/admin" className="hover:text-primary">Admin</Link>
            <Link href="/legal" className="hover:text-primary">Legal & Rules</Link>
          </div>
        </div>
      </footer>

      {/* Consistent Mobile Bottom Nav (PDF Page 6: Home · Explore · Services · Saved · Account) */}
      {!isStayDetail && (
        <nav
          aria-label="Mobile navigation"
          className="safe-bottom fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-border bg-canvas/98 backdrop-blur lg:hidden"
        >
          {mobileBottomNav.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-[58px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition",
                  item.match ? "text-primary" : "text-muted hover:text-ink"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
