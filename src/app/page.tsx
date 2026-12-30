"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Building2,
  UtensilsCrossed,
  ShoppingBasket,
  BookOpen,
  ShieldCheck,
  ArrowRight,
  ClipboardCheck
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { Button, Card, Input } from "@/components/ui/primitives";
import { ListingCard, type ListingCardData } from "@/components/ListingCard";
import { SponsorBanner, type SponsorItem } from "@/components/SponsorBanner";
import { TrustBadge } from "@/components/TrustBadge";

export default function HomePage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [stays, setStays] = useState<ListingCardData[]>([]);
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/stays");
      if (res.ok) {
        const data = (await res.json()) as {
          stays: ListingCardData[];
          sponsors: SponsorItem[];
        };
        setStays(data.stays.slice(0, 3));
        setSponsors(data.sponsors);
      }
    })();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/stays${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
  };

  const modules = [
    {
      href: "/stays",
      icon: Building2,
      title: locale === "bn" ? "যাচাইকৃত বাসা ও মেস" : "Checked stays & true cost",
      desc:
        locale === "bn"
          ? "L0–L3 ট্রাস্ট ব্যাজ, যাতায়াতসহ আসল মাসিক খরচ ও অভিভাবক লিংক।"
          : "L0–L3 trust levels, commute-included monthly cost, 48h bed hold & parent link."
    },
    {
      href: "/mystay",
      icon: ClipboardCheck,
      title: locale === "bn" ? "আমার বাসা ও রসিদ" : "My Stay & rent receipts",
      desc:
        locale === "bn"
          ? "ওঠার ছবি, অগ্রিম শর্ত, UPI রসিদ ও অভিযোগ ট্র্যাকার।"
          : "Move-in photos, deposit terms, owner-confirmed UPI receipts & complaints."
    },
    {
      href: "/mess",
      icon: UtensilsCrossed,
      title: locale === "bn" ? "মেস মিল ও খরচ হিসাব" : "Mess meal & expense count",
      desc:
        locale === "bn"
          ? "রাত ১০টার আগে মিল চিহ্নিত করুন ও এক ট্যাপে মাসের হিসাব দেখুন।"
          : "Mark tomorrow’s meals by 10 pm and calculate exact month-end dues."
    },
    {
      href: "/veg",
      icon: ShoppingBasket,
      title: locale === "bn" ? "সকালের সবজি অর্ডার" : "Morning market vegetables",
      desc:
        locale === "bn"
          ? "রাত ৯টার আগে অর্ডার, সকাল ৭–৯টায় গেটে ডেলিভারি ও ৪-ডিজিট কোড।"
          : "Order before 9 pm, 7–9 am delivery with code check, auto-added to mess."
    },
    {
      href: "/books",
      icon: BookOpen,
      title: locale === "bn" ? "পুরোনো বই বিনিময়" : "Old-book exchange",
      desc:
        locale === "bn"
          ? "ISBN স্ক্যান করে কোর্স ও সেমিস্টার অনুযায়ী আসল বই কেনাবেচা।"
          : "ISBN lookup, original printed books only, MRP cap & wanted alerts."
    }
  ];

  return (
    <div className="space-y-10">
      {/* Hero Section */}
      <section className="overflow-hidden rounded-card border border-border bg-surface p-6 shadow-sm sm:p-10">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {t.hero.trustNote}
          </div>
          <h1 className="text-[28px] font-bold leading-tight text-ink sm:text-[36px]">
            {t.hero.title}
          </h1>
          <p className="text-base leading-relaxed text-muted">{t.hero.subtitle}</p>

          <form onSubmit={handleSearch} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.hero.searchPlaceholder}
                className="pl-10"
                aria-label="Search area near college"
              />
            </div>
            <Button type="submit" size="lg">
              {t.hero.findStays}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Link href="/owner">
              <Button type="button" variant="secondary" size="lg" className="w-full sm:w-auto">
                {t.hero.postStay}
              </Button>
            </Link>
          </form>
        </div>
      </section>

      {/* Core Modules Grid */}
      <section aria-labelledby="modules-heading" className="space-y-4">
        <h2 id="modules-heading" className="text-xl font-bold text-ink">
          {locale === "bn" ? "একটি অ্যাপে ক্যাম্পাসের সব সমাধান" : "Everything for student living in one app"}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {modules.map((m) => (
            <Link key={m.href} href={m.href} className="group block">
              <Card className="flex h-full flex-col gap-3 transition duration-DEFAULT group-hover:border-primary/40 group-hover:shadow-md">
                <span className="flex h-10 w-10 items-center justify-center rounded-control bg-primary-soft text-primary">
                  <m.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-sm font-bold text-ink group-hover:text-primary">{m.title}</h3>
                <p className="text-xs leading-relaxed text-muted">{m.desc}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Checked Stays */}
      <section aria-labelledby="featured-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="featured-heading" className="text-xl font-bold text-ink">
            {locale === "bn" ? "যাদবপুর এলাকার যাচাইকৃত বাসা" : "Checked stays near Jadavpur University"}
          </h2>
          <Link href="/stays" className="text-sm font-semibold text-primary hover:underline">
            {locale === "bn" ? "সব দেখুন →" : "See all stays →"}
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {stays.map((stay) => (
            <ListingCard key={stay.id} stay={stay} />
          ))}
        </div>
      </section>

      {/* Trust Levels Legend */}
      <section aria-labelledby="trust-heading" className="rounded-card border border-border bg-surface p-6">
        <h2 id="trust-heading" className="text-lg font-bold text-ink">
          {locale === "bn" ? "চারটি ট্রাস্ট স্তর — যাচাইকৃত তথ্য" : "Four transparent trust levels"}
        </h2>
        <p className="mt-1 text-xs text-muted">{t.stays.visualSafetyNote}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(["L0", "L1", "L2", "L3"] as const).map((lvl) => (
            <div key={lvl} className="rounded-control border border-border bg-canvas p-3">
              <TrustBadge level={lvl} showExplanation />
            </div>
          ))}
        </div>
      </section>

      {/* Clearly Labelled Local Sponsor (Section 5.5) */}
      {sponsors[0] && <SponsorBanner sponsor={sponsors[0]} />}
    </div>
  );
}
