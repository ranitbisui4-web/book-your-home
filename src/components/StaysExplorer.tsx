"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Map,
  List,
  Columns2,
  Scale,
  Share2,
  CheckCircle2,
  Heart,
  SlidersHorizontal,
  History,
  X
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { Button, Card, Input, Select, FormField } from "@/components/ui/primitives";
import { ListingCard, type ListingCardData } from "@/components/ListingCard";
import { StaysMap } from "@/components/StaysMap";
import { SponsorBanner, type SponsorItem } from "@/components/SponsorBanner";
import { cn } from "@/lib/utils";

interface StayApiItem extends ListingCardData {
  lat: number;
  lng: number;
}

interface StaysExplorerProps {
  initialStays: StayApiItem[];
  initialAreas: Array<{ id: string; name: string }>;
  initialCollege: { name: string; lat: number; lng: number };
  initialSponsors: SponsorItem[];
}

export function StaysExplorer({
  initialStays,
  initialAreas,
  initialCollege,
  initialSponsors
}: StaysExplorerProps) {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [areaId, setAreaId] = useState(searchParams.get("areaId") ?? "");
  const [maxDistanceKm, setMaxDistanceKm] = useState("");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") ?? "");
  const [propertyType, setPropertyType] = useState(searchParams.get("type") ?? "");
  const [genderAllowed, setGenderAllowed] = useState("");
  const [sharing, setSharing] = useState("");
  const [food, setFood] = useState("");
  const [availability, setAvailability] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(searchParams.get("saved") === "1");
  const [sort, setSort] = useState("highest_trust");
  const [viewMode, setViewMode] = useState<"list" | "map" | "split">("list");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [stays, setStays] = useState<StayApiItem[]>(initialStays);
  const [loading, setLoading] = useState(false);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);

  // Keep savedOnly synced if user taps Saved in mobile bottom nav
  useEffect(() => {
    if (searchParams.get("saved") === "1") {
      setSavedOnly(true);
    }
  }, [searchParams]);

  // Close mobile filter drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("campusnest_saved_stays") ?? "[]") as string[];
      if (Array.isArray(saved)) setSavedIds(saved);
      const hist = JSON.parse(window.localStorage.getItem("campusnest_search_history") ?? "[]") as string[];
      if (Array.isArray(hist)) setRecentSearches(hist);
    } catch {
      // ignore storage errors
    }
  }, []);

  const recordSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
      try {
        window.localStorage.setItem("campusnest_search_history", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem("campusnest_saved_stays", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const activeFilterCount = [
    q.trim(),
    areaId,
    maxDistanceKm,
    maxPrice,
    propertyType,
    genderAllowed,
    sharing,
    food,
    availability,
    verifiedOnly ? "1" : "",
    savedOnly ? "1" : ""
  ].filter(Boolean).length;

  const hasApiFilters = Boolean(
    q.trim() ||
      areaId ||
      maxDistanceKm ||
      maxPrice ||
      propertyType ||
      genderAllowed ||
      sharing ||
      food ||
      availability ||
      verifiedOnly ||
      sort !== "highest_trust"
  );

  const fetchStays = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (areaId) params.set("areaId", areaId);
    if (maxDistanceKm) params.set("maxDistanceKm", maxDistanceKm);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (propertyType) params.set("type", propertyType);
    if (genderAllowed) params.set("gender", genderAllowed);
    if (sharing) params.set("sharing", sharing);
    if (food) params.set("food", food);
    if (availability) params.set("availability", availability);
    if (verifiedOnly) params.set("verifiedOnly", "true");
    if (sort) params.set("sort", sort);

    const res = await fetch(`/api/stays?${params.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { stays: StayApiItem[] };
      setStays(data.stays);
    }
    setLoading(false);
  }, [
    q,
    areaId,
    maxDistanceKm,
    maxPrice,
    propertyType,
    genderAllowed,
    sharing,
    food,
    availability,
    verifiedOnly,
    sort
  ]);

  useEffect(() => {
    if (!hasApiFilters) {
      setStays(initialStays);
      return;
    }
    void fetchStays();
  }, [hasApiFilters, fetchStays, initialStays]);

  const visibleStays = useMemo(
    () => (savedOnly ? stays.filter((s) => savedIds.includes(s.id)) : stays),
    [stays, savedOnly, savedIds]
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const resetAll = () => {
    setQ("");
    setAreaId("");
    setMaxDistanceKm("");
    setMaxPrice("");
    setPropertyType("");
    setGenderAllowed("");
    setSharing("");
    setFood("");
    setAvailability("");
    setVerifiedOnly(false);
    setSavedOnly(false);
    setSort("highest_trust");
  };

  const handleShareWithParents = async () => {
    const ids = compareIds.length > 0 ? compareIds : visibleStays.slice(0, 3).map((s) => s.id);
    if (ids.length === 0) return;
    setShareBusy(true);
    const res = await fetch("/api/shortlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Shortlisted Stays near JU", listingIds: ids })
    });
    if (res.ok) {
      const data = (await res.json()) as { shareUrl: string };
      setShareUrl(`${window.location.origin}${data.shareUrl}`);
    }
    setShareBusy(false);
  };

  const filterControls = (
    <div className="space-y-4">
      <FormField id="stay-q" label="Area or property name">
        <Input
          id="stay-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onBlur={() => recordSearch(q)}
          onKeyDown={(e) => {
            if (e.key === "Enter") recordSearch(q);
          }}
          placeholder="8B, Surya Sen, Sulekha..."
        />
      </FormField>

      <FormField id="stay-area" label="Locality">
        <Select id="stay-area" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
          <option value="">All localities</option>
          {initialAreas.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </Select>
      </FormField>

      <FormField id="stay-price" label="Max monthly cost (₹)">
        <Input
          id="stay-price"
          type="number"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="e.g. 6000"
        />
      </FormField>

      <FormField id="stay-dist" label="Distance from campus">
        <Select id="stay-dist" value={maxDistanceKm} onChange={(e) => setMaxDistanceKm(e.target.value)}>
          <option value="">Any distance</option>
          <option value="0.5">Within 500 m</option>
          <option value="1">Within 1 km</option>
          <option value="2">Within 2 km</option>
          <option value="5">Within 5 km</option>
        </Select>
      </FormField>

      <FormField id="stay-type" label="Stay type">
        <Select id="stay-type" value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
          <option value="">All types</option>
          <option value="mess">Mess</option>
          <option value="pg">PG</option>
          <option value="hostel">Hostel</option>
          <option value="flat">Flat share</option>
        </Select>
      </FormField>

      <FormField id="stay-gender" label="Resident type">
        <Select id="stay-gender" value={genderAllowed} onChange={(e) => setGenderAllowed(e.target.value)}>
          <option value="">Any / Co-ed</option>
          <option value="boys">Boys</option>
          <option value="girls">Girls</option>
        </Select>
      </FormField>

      <FormField id="stay-sharing" label="Room sharing">
        <Select id="stay-sharing" value={sharing} onChange={(e) => setSharing(e.target.value)}>
          <option value="">Any sharing</option>
          <option value="1">Single</option>
          <option value="2">Double</option>
          <option value="3">Triple / 3+</option>
        </Select>
      </FormField>

      <FormField id="stay-food" label="Food included">
        <Select id="stay-food" value={food} onChange={(e) => setFood(e.target.value)}>
          <option value="">Any</option>
          <option value="included">Food est. included</option>
          <option value="excluded">Food excluded</option>
        </Select>
      </FormField>

      <FormField id="stay-avail" label="Availability">
        <Select id="stay-avail" value={availability} onChange={(e) => setAvailability(e.target.value)}>
          <option value="">Live & unconfirmed</option>
          <option value="live">Confirmed vacant only</option>
          <option value="unconfirmed">Unconfirmed (5–9 days)</option>
        </Select>
      </FormField>

      <div className="space-y-2 border-t border-border pt-3">
        <label className="flex min-h-[42px] cursor-pointer items-center gap-2.5 text-sm text-ink">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="h-4 w-4 accent-[#126344]"
          />
          Verified only (L1–L3)
        </label>
        <label className="flex min-h-[42px] cursor-pointer items-center gap-2.5 text-sm text-ink">
          <input
            type="checkbox"
            checked={savedOnly}
            onChange={(e) => setSavedOnly(e.target.checked)}
            className="h-4 w-4 accent-[#126344]"
          />
          <Heart className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Saved stays ({savedIds.length})
        </label>
      </div>

      {recentSearches.length > 0 && (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Recent searches
          </p>
          <div className="flex flex-wrap gap-1.5">
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQ(term)}
                className="rounded-control border border-border bg-surface px-2.5 py-1 text-xs text-ink hover:border-primary"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-muted">{t.stays.noReligionCaste}</p>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {savedOnly ? "Saved stays" : t.stays.title}
          </h1>
          <p className="mt-1 text-sm text-muted">{t.stays.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {compareIds.length >= 2 && (
            <Button
              size="sm"
              onClick={() => router.push(`/stays/compare?ids=${compareIds.join(",")}`)}
            >
              <Scale className="h-4 w-4" aria-hidden="true" />
              Compare ({compareIds.length})
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            loading={shareBusy}
            onClick={() => void handleShareWithParents()}
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {t.stays.shareParents}
          </Button>
        </div>
      </div>

      {shareUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-primary/25 bg-primary-soft px-4 py-3 text-sm text-primary">
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Parent share link ready:
          </span>
          <Link href={shareUrl} className="break-all font-semibold underline">
            {shareUrl}
          </Link>
        </div>
      )}

      {/* Desktop Sidebar + Results Layout */}
      <div className="grid gap-6 lg:grid-cols-[272px_minmax(0,1fr)] lg:items-start">
        {/* Desktop Filters Sidebar */}
        <aside
          aria-label="Filter stays"
          className="hidden rounded-card border border-border bg-canvas p-5 lg:sticky lg:top-[84px] lg:block"
        >
          <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-semibold text-ink">Filters</h2>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="text-xs font-medium text-primary hover:underline"
              >
                Reset ({activeFilterCount})
              </button>
            )}
          </div>
          {filterControls}
        </aside>

        {/* Main Results Column */}
        <div className="min-w-0 space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface p-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              </Button>
              <span className="text-sm font-medium text-ink">
                {visibleStays.length} stay{visibleStays.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Sort stays"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="min-h-[40px] w-auto text-sm"
              >
                <option value="highest_trust">Highest trust</option>
                <option value="lowest_cost">Lowest monthly cost</option>
                <option value="nearest">Nearest to campus</option>
              </Select>

              <div className="inline-flex rounded-control border border-border bg-canvas p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="List view"
                  className={cn(
                    "inline-flex min-h-[36px] items-center gap-1 rounded-[6px] px-2.5 text-xs font-medium",
                    viewMode === "list" ? "bg-primary text-white" : "text-ink"
                  )}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">List</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("split")}
                  aria-label="Split list and map view"
                  className={cn(
                    "hidden min-h-[36px] items-center gap-1 rounded-[6px] px-2.5 text-xs font-medium xl:inline-flex",
                    viewMode === "split" ? "bg-primary text-white" : "text-ink"
                  )}
                >
                  <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Split
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("map")}
                  aria-label="Map view"
                  className={cn(
                    "inline-flex min-h-[36px] items-center gap-1 rounded-[6px] px-2.5 text-xs font-medium",
                    viewMode === "map" ? "bg-primary text-white" : "text-ink"
                  )}
                >
                  <Map className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Map</span>
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="stay-grid">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-80 animate-pulse rounded-card border border-border bg-surface" />
              ))}
            </div>
          ) : visibleStays.length === 0 ? (
            <Card className="space-y-3 py-12 text-center">
              <p className="text-base font-semibold text-ink">
                {savedOnly ? "No saved stays yet" : "No matching stays found"}
              </p>
              <p className="text-sm text-muted">
                {savedOnly
                  ? "Tap the heart icon on any listing to save it here."
                  : "Try widening your monthly budget, sharing, or food filter."}
              </p>
              <div className="pt-1">
                <Button size="sm" variant="secondary" onClick={resetAll}>
                  Show all stays
                </Button>
              </div>
            </Card>
          ) : viewMode === "map" ? (
            <StaysMap stays={visibleStays} college={initialCollege} />
          ) : viewMode === "split" ? (
            <div className="grid gap-5 xl:grid-cols-12">
              <div className="grid gap-4 sm:grid-cols-2 xl:col-span-7">
                {visibleStays.map((stay) => (
                  <ListingCard
                    key={stay.id}
                    stay={stay}
                    variant="compact"
                    selectedForCompare={compareIds.includes(stay.id)}
                    onToggleCompare={toggleCompare}
                    isSaved={savedIds.includes(stay.id)}
                    onToggleSave={toggleSave}
                  />
                ))}
              </div>
              <div className="xl:sticky xl:top-[84px] xl:col-span-5 xl:self-start">
                <StaysMap stays={visibleStays} college={initialCollege} />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 xl:gap-5">
              {visibleStays.map((stay) => (
                <ListingCard
                  key={stay.id}
                  stay={stay}
                  selectedForCompare={compareIds.includes(stay.id)}
                  onToggleCompare={toggleCompare}
                  isSaved={savedIds.includes(stay.id)}
                  onToggleSave={toggleSave}
                />
              ))}
            </div>
          )}

          {initialSponsors[1] && <SponsorBanner sponsor={initialSponsors[1]} />}
        </div>
      </div>

      {/* Mobile & Tablet Slide-Up Filter Drawer (PDF Page 5) */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter stays"
          className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden"
        >
          <div
            className="fixed inset-0 bg-ink/45"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="safe-bottom relative z-10 flex max-h-[88vh] flex-col rounded-t-[16px] bg-canvas shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-base font-bold text-ink">Filters</h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-control border border-border"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">{filterControls}</div>
            <div className="grid grid-cols-2 gap-3 border-t border-border bg-canvas px-5 py-3">
              <Button variant="secondary" onClick={resetAll}>
                Reset
              </Button>
              <Button onClick={() => setDrawerOpen(false)}>
                Show {visibleStays.length} stays
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
