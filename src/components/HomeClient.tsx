"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  MapPin,
  Home,
  UtensilsCrossed,
  ShoppingBasket,
  BookOpen,
  ArrowRight,
  LayoutDashboard
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { Button, Card, Input } from "@/components/ui/primitives";
import { ListingCard, type ListingCardData } from "@/components/ListingCard";
import { SponsorBanner, type SponsorItem } from "@/components/SponsorBanner";
import { TrustBadge } from "@/components/TrustBadge";

interface HomeClientProps {
  initialStays: ListingCardData[];
  areas: Array<{ id: string; name: string; nameBn: string }>;
  sponsors: SponsorItem[];
}

export function HomeClient({ initialStays, areas, sponsors }: HomeClientProps) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/stays${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
  };

  // Audit recommendation: 4 clear student service shortcuts
  const services = [
    {
      href: "/stays",
      icon: Home,
      title: locale === "bn" ? "পিজি ও মেস" : "PG & Mess",
      desc: locale === "bn" ? "আপনার পরের বাসা খুঁজুন" : "Find your next home"
    },
    {
      href: "/mess",
      icon: UtensilsCrossed,
      title: locale === "bn" ? "মেস ম্যানেজার" : "Mess Manager",
      desc: locale === "bn" ? "মিল ও বাজার খরচ" : "Meals and expenses"
    },
    {
      href: "/veg",
      icon: ShoppingBasket,
      title: locale === "bn" ? "সকালের সবজি বাজার" : "Fresh Market",
      desc: locale === "bn" ? "তাজা সবজি অর্ডার" : "Morning vegetables"
    },
    {
      href: "/books",
      icon: BookOpen,
      title: locale === "bn" ? "পুরোনো বই বিনিময়" : "Book Exchange",
      desc: locale === "bn" ? "আসল বই কেনাবেচা" : "Buy and sell books"
    }
  ];

  return (
    <div className="space-y-8">
      {/* Search-first Deep Forest Green Hero */}
      <section className="overflow-hidden rounded-[20px] bg-forest p-6 text-white shadow-sm sm:p-10">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-accent">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === "bn" ? "যাদবপুর বিশ্ববিদ্যালয়, কলকাতা" : "Jadavpur University, Kolkata"}</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-[30px] font-bold leading-tight tracking-tight sm:text-[42px]">
              {t.hero.title}
            </h1>
            <p className="text-sm leading-relaxed text-white/80 sm:text-base">
              {t.hero.subtitle}
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="flex flex-col gap-2.5 rounded-card bg-surface p-2.5 text-ink shadow-md sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.hero.searchPlaceholder}
                className="border-0 bg-canvas pl-10 focus:ring-0"
                aria-label="Search PG, mess or location"
              />
            </div>
            <Button type="submit" size="lg" className="w-full shrink-0 sm:w-auto">
              {t.hero.findStays}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>

          {/* Popular area quick chips */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-white/65">
              {locale === "bn" ? "জনপ্রিয় এলাকা:" : "Popular areas:"}
            </span>
            {areas.map((a) => (
              <Link
                key={a.id}
                href={`/stays?areaId=${a.id}`}
                className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-medium text-white transition hover:bg-white/20"
              >
                {locale === "bn" ? a.nameBn : a.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4 Clean Student Service Shortcuts */}
      <section aria-labelledby="services-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="services-heading" className="text-lg font-bold text-ink sm:text-xl">
            {locale === "bn" ? "শিক্ষার্থী সেবা দেখুন" : "Explore student services"}
          </h2>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline sm:text-sm"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            {locale === "bn" ? "ড্যাশবোর্ড" : "Unified dashboard"}
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {services.map((s) => (
            <Link key={s.href} href={s.href} className="group block">
              <Card className="flex h-full items-start gap-3.5 p-4 transition duration-DEFAULT group-hover:border-primary/45 group-hover:shadow-md">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-primary-soft text-forest transition group-hover:bg-forest group-hover:text-white">
                  <s.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-ink group-hover:text-primary sm:text-base">
                    {s.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">{s.desc}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Verified Stays (SSR-rendered immediately, zero loading flash!) */}
      <section aria-labelledby="featured-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 id="featured-heading" className="text-lg font-bold text-ink sm:text-xl">
              {locale === "bn" ? "যাচাইকৃত বাসা" : "Verified stays"}
            </h2>
            <p className="text-xs text-muted">
              Complete monthly cost including electricity, Wi-Fi, meals and commute
            </p>
          </div>
          <Link
            href="/stays"
            className="text-xs font-bold uppercase tracking-wide text-primary hover:underline sm:text-sm"
          >
            {locale === "bn" ? "সব দেখুন →" : "View all →"}
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {initialStays.slice(0, 3).map((stay) => (
            <ListingCard key={stay.id} stay={stay} />
          ))}
        </div>
      </section>

      {/* Trust Levels L0–L3 Differentiator */}
      <section aria-labelledby="trust-heading" className="rounded-card border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="trust-heading" className="text-lg font-bold text-ink">
            {locale === "bn" ? "চারটি ট্রাস্ট স্তর (L0–L3)" : "How our L0–L3 trust levels work"}
          </h2>
          <Link href="/legal" className="text-xs font-semibold text-primary hover:underline">
            Safety & legal rules →
          </Link>
        </div>
        <p className="mt-1 text-xs text-muted">{t.stays.visualSafetyNote}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(["L0", "L1", "L2", "L3"] as const).map((lvl) => (
            <div key={lvl} className="rounded-control border border-border bg-canvas p-3">
              <TrustBadge level={lvl} showExplanation />
            </div>
          ))}
        </div>
      </section>

      {sponsors[0] && <SponsorBanner sponsor={sponsors[0]} />}
    </div>
  );
}
