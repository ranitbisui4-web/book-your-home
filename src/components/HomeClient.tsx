"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Home,
  UtensilsCrossed,
  ShoppingBasket,
  BookOpen,
  ArrowRight
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { Button, Input, Select, FormField } from "@/components/ui/primitives";
import { ListingCard, type ListingCardData } from "@/components/ListingCard";
import { SponsorBanner, type SponsorItem } from "@/components/SponsorBanner";
import { TrustBadge } from "@/components/TrustBadge";
import { SafeImage } from "@/components/SafeImage";

interface HomeClientProps {
  initialStays: ListingCardData[];
  areas: Array<{ id: string; name: string; nameBn: string }>;
  sponsors: SponsorItem[];
}

export function HomeClient({ initialStays, areas, sponsors }: HomeClientProps) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [areaId, setAreaId] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (areaId) params.set("areaId", areaId);
    if (propertyType) params.set("type", propertyType);
    if (maxPrice) params.set("maxPrice", maxPrice);
    const qs = params.toString();
    router.push(`/stays${qs ? `?${qs}` : ""}`);
  };

  const services = [
    {
      href: "/stays",
      icon: Home,
      title: locale === "bn" ? "পিজি ও মেস" : "PG & Mess",
      desc: locale === "bn" ? "যাচাইকৃত বাসা ও আসল খরচ" : "Checked stays with true monthly cost"
    },
    {
      href: "/mess",
      icon: UtensilsCrossed,
      title: locale === "bn" ? "মেস ম্যানেজার" : "Mess Manager",
      desc: locale === "bn" ? "দৈনিক মিল ও বাজার হিসাব" : "Daily meal count and split bills"
    },
    {
      href: "/veg",
      icon: ShoppingBasket,
      title: locale === "bn" ? "সকালের সবজি" : "Fresh Market",
      desc: locale === "bn" ? "রাত ৯টার আগে অর্ডার" : "Order before 9 pm, 7–9 am delivery"
    },
    {
      href: "/books",
      icon: BookOpen,
      title: locale === "bn" ? "পুরোনো বই" : "Book Exchange",
      desc: locale === "bn" ? "কোর্স ও সেমিস্টারের বই" : "Original textbooks by semester"
    }
  ];

  return (
    <div className="space-y-12 lg:space-y-16">
      {/* Photography-Led Responsive Hero (photo above on mobile, side-by-side on laptop/desktop) */}
      <section className="grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
        <div className="order-1 overflow-hidden rounded-card border border-border bg-surface lg:order-2 lg:col-span-6">
          <div className="aspect-[16/10] w-full">
            <SafeImage
              src="/images/hero-campus-living.jpg"
              alt="College students studying and exploring student rooms together in a bright shared study space"
              eager
              fallbackLabel="Campus student living"
            />
          </div>
        </div>

        <div className="order-2 space-y-5 lg:order-1 lg:col-span-6">
          <div className="space-y-3">
            <h1 className="text-[clamp(1.9rem,4vw,3.15rem)] font-bold leading-[1.1] tracking-tight text-ink">
              {t.hero.title}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-base">
              {t.hero.subtitle}
            </p>
          </div>

          {/* Clean Search Card (stacked on mobile, compact grid on tablet/desktop) */}
          <form
            onSubmit={handleSearch}
            aria-label="Find your stay"
            className="space-y-3 rounded-card border border-border bg-surface p-4 sm:p-5"
          >
            <p className="text-sm font-semibold text-ink">
              {locale === "bn" ? "আপনার বাসা খুঁজুন" : "Find your stay"}
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField id="hero-area" label={locale === "bn" ? "কলেজ বা এলাকা" : "College or area"}>
                <Select
                  id="hero-area"
                  value={areaId}
                  onChange={(e) => setAreaId(e.target.value)}
                >
                  <option value="">Jadavpur University area</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {locale === "bn" ? a.nameBn : a.name}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="hero-type" label={locale === "bn" ? "থাকার ধরন" : "Stay type"}>
                <Select
                  id="hero-type"
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                >
                  <option value="">PG / Mess / Flat</option>
                  <option value="mess">Mess</option>
                  <option value="pg">PG</option>
                  <option value="hostel">Hostel</option>
                  <option value="flat">Flat share</option>
                </Select>
              </FormField>

              <FormField id="hero-budget" label={locale === "bn" ? "মাসিক বাজেট" : "Monthly budget"}>
                <Input
                  id="hero-budget"
                  type="number"
                  min={1000}
                  step={500}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Any budget (₹)"
                />
              </FormField>
            </div>

            <Button type="submit" size="lg" className="w-full sm:w-auto">
              <Search className="h-4 w-4" aria-hidden="true" />
              {t.hero.findStays}
            </Button>
          </form>

          <p className="text-xs text-muted">{t.noPaymentsRule}</p>
        </div>
      </section>

      {/* Featured Photography-Led Stays ("Good places, close to campus.") */}
      <section aria-labelledby="featured-heading" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-1">
            <h2 id="featured-heading" className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {locale === "bn" ? "ক্যাম্পাসের কাছে ভালো বাসা।" : "Good places, close to campus."}
            </h2>
            <p className="text-sm text-muted">
              True monthly cost shown upfront — rent, electricity, Wi-Fi, meals and commute.
            </p>
          </div>
          <Link
            href="/stays"
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            {locale === "bn" ? "সব দেখুন" : "View all stays"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="stay-grid">
          {initialStays.slice(0, 3).map((stay) => (
            <ListingCard key={stay.id} stay={stay} />
          ))}
        </div>
      </section>

      {/* Practical Student Services (1 col on 320px, 2 col on 375px+, 4 col on laptop/desktop) */}
      <section aria-labelledby="services-heading" className="space-y-5 border-t border-border pt-10">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-1">
            <h2 id="services-heading" className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {locale === "bn" ? "দৈনন্দিন ক্যাম্পাস সেবা" : "Everyday student services"}
            </h2>
            <p className="text-sm text-muted">
              One account for housing, mess bills, morning vegetables and semester textbooks.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="text-sm font-semibold text-primary hover:underline"
          >
            {locale === "bn" ? "ড্যাশবোর্ড খুলুন →" : "Open student dashboard →"}
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {services.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="group flex min-w-0 items-start gap-3 rounded-card border border-border bg-canvas p-4 transition hover:border-primary/40 hover:bg-surface"
            >
              <s.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-ink group-hover:text-primary sm:text-base">
                  {s.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{s.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* How It Works — Transparent L0-L3 Verification */}
      <section
        id="how-it-works"
        aria-labelledby="how-heading"
        className="scroll-mt-20 space-y-5 rounded-card border border-border bg-surface p-5 sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-1">
            <h2 id="how-heading" className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {locale === "bn" ? "কীভাবে যাচাই করি" : "How verification works"}
            </h2>
            <p className="text-sm text-muted">
              Every listing states plainly what was checked, by whom and when.{" "}
              <span className="font-medium text-ink">
                Visual checks are not structural safety certificates.
              </span>
            </p>
          </div>
          <Link href="/legal" className="text-sm font-semibold text-primary hover:underline">
            Safety & legal rules →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(["L0", "L1", "L2", "L3"] as const).map((lvl) => (
            <div
              key={lvl}
              className="rounded-control border border-border bg-canvas p-3.5"
            >
              <TrustBadge level={lvl} showExplanation />
            </div>
          ))}
        </div>
      </section>

      {sponsors[0] && <SponsorBanner sponsor={sponsors[0]} />}
    </div>
  );
}
