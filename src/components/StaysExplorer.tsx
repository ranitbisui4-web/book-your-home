"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Map,
  List,
  Scale,
  Share2,
  ShieldCheck,
  CheckCircle2,
  Heart,
  SlidersHorizontal,
  History
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { Button, Card, Input, Select, FormField } from "@/components/ui/primitives";
import { ListingCard, type ListingCardData } from "@/components/ListingCard";
import { StaysMap } from "@/components/StaysMap";
import { SponsorBanner, type SponsorItem } from "@/components/SponsorBanner";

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
  const [maxPrice, setMaxPrice] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [genderAllowed, setGenderAllowed] = useState("");
  const [sharing, setSharing] = useState("");
  const [food, setFood] = useState("");
  const [availability, setAvailability] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sort, setSort] = useState("highest_trust");
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [filtersOpen, setFiltersOpen] = useState(true);

  const [stays, setStays] = useState<StayApiItem[]>(initialStays);
  const [loading, setLoading] = useState(false);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);

  // Hydrate saved listings & recent searches from localStorage
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("campusnest_saved_stays") ?? "[]") as string[];
      if (Array.isArray(saved)) setSavedIds(saved);
      const hist = JSON.parse(window.localStorage.getItem("campusnest_search_history") ?? "[]") as string[];
      if (Array.isArray(hist)) setRecentSearches(hist);
    } catch {
      // ignore storage errors
    }
    // Collapse filters on narrow phones by default
    if (window.innerWidth < 768) {
      setFiltersOpen(false);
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

  const hasActiveFilters = Boolean(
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
    if (!hasActiveFilters) {
      setStays(initialStays);
      return;
    }
    void fetchStays();
  }, [hasActiveFilters, fetchStays, initialStays]);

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">{t.stays.title}</h1>
          <p className="mt-1 text-sm text-muted">{t.stays.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setFiltersOpen((v) => !v)}
            className="md:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filters
          </Button>
          <Button
            variant={viewMode === "list" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setViewMode("list")}
          >
            <List className="h-4 w-4" aria-hidden="true" />
            {t.stays.listView}
          </Button>
          <Button
            variant={viewMode === "map" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setViewMode("map")}
          >
            <Map className="h-4 w-4" aria-hidden="true" />
            {t.stays.mapView}
          </Button>
        </div>
      </div>

      {/* Filters Card (NO religion or caste filters) */}
      {filtersOpen && (
        <Card className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FormField id="stay-q" label="Area or name">
              <Input
                id="stay-q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onBlur={() => recordSearch(q)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") recordSearch(q);
                }}
                placeholder="e.g. 8B, Surya Sen, Sulekha"
              />
            </FormField>
            <FormField id="stay-area" label="Locality">
              <Select id="stay-area" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                <option value="">All localities</option>
                {initialAreas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField id="stay-price" label="Max true monthly cost (₹)">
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
            <FormField id="stay-type" label="Accommodation type">
              <Select id="stay-type" value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
                <option value="">All types</option>
                <option value="mess">Mess</option>
                <option value="pg">PG</option>
                <option value="hostel">Hostel</option>
                <option value="flat">Flat share</option>
              </Select>
            </FormField>
            <FormField id="stay-gender" label="Boys / Girls / Co-ed">
              <Select id="stay-gender" value={genderAllowed} onChange={(e) => setGenderAllowed(e.target.value)}>
                <option value="">Any</option>
                <option value="boys">Boys</option>
                <option value="girls">Girls</option>
              </Select>
            </FormField>
            <FormField id="stay-sharing" label="Room sharing">
              <Select id="stay-sharing" value={sharing} onChange={(e) => setSharing(e.target.value)}>
                <option value="">Any sharing</option>
                <option value="1">Single</option>
                <option value="2">Double sharing</option>
                <option value="3">Triple / 3+ sharing</option>
              </Select>
            </FormField>
            <FormField id="stay-food" label="Food included">
              <Select id="stay-food" value={food} onChange={(e) => setFood(e.target.value)}>
                <option value="">Any</option>
                <option value="included">Food estimate included</option>
                <option value="excluded">Food excluded</option>
              </Select>
            </FormField>
            <FormField id="stay-avail" label="Availability status">
              <Select id="stay-avail" value={availability} onChange={(e) => setAvailability(e.target.value)}>
                <option value="">Live & unconfirmed</option>
                <option value="live">Confirmed vacant only</option>
                <option value="unconfirmed">Unconfirmed (5–9 days)</option>
              </Select>
            </FormField>
            <FormField id="stay-sort" label="Sort by">
              <Select id="stay-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="highest_trust">Highest trust level</option>
                <option value="lowest_cost">Lowest true monthly cost</option>
                <option value="nearest">Nearest to campus</option>
              </Select>
            </FormField>
            <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-control border border-border bg-canvas px-3 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => setVerifiedOnly(e.target.checked)}
                />
                Verified only (L1–L3)
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-control border border-border bg-canvas px-3 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={savedOnly}
                  onChange={(e) => setSavedOnly(e.target.checked)}
                />
                <Heart className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                Saved ({savedIds.length})
              </label>
              <Button type="button" variant="secondary" onClick={resetAll}>
                Reset
              </Button>
            </div>
          </div>

          {recentSearches.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs">
              <span className="inline-flex items-center gap-1 text-muted">
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                Recent:
              </span>
              {recentSearches.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQ(term)}
                  className="rounded-full border border-border bg-canvas px-2.5 py-1 font-medium text-ink hover:border-primary"
                >
                  {term}
                </button>
              ))}
            </div>
          )}

          <p className="flex items-center gap-1.5 text-xs text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {t.stays.noReligionCaste}
          </p>
        </Card>
      )}

      {/* Results & Compare bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-primary/25 bg-primary-soft px-4 py-3">
        <div className="text-sm font-medium text-ink">
          <strong>{visibleStays.length}</strong> stay{visibleStays.length === 1 ? "" : "s"} shown
          {compareIds.length > 0 && (
            <span className="ml-2 font-semibold text-primary">
              · {compareIds.length}/4 selected to compare
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {compareIds.length >= 2 && (
            <Button
              size="sm"
              onClick={() => router.push(`/stays/compare?ids=${compareIds.join(",")}`)}
            >
              <Scale className="h-4 w-4" aria-hidden="true" />
              {t.stays.compare} ({compareIds.length})
            </Button>
          )}
          <Button size="sm" variant="secondary" loading={shareBusy} onClick={() => void handleShareWithParents()}>
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {t.stays.shareParents}
          </Button>
        </div>
      </div>

      {shareUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-success/40 bg-success-soft px-4 py-3 text-sm text-success">
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Parent share link ready:
          </span>
          <Link href={shareUrl} className="break-all font-semibold underline">
            {shareUrl}
          </Link>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-card border border-border bg-surface" />
          ))}
        </div>
      ) : visibleStays.length === 0 ? (
        <Card className="space-y-2 py-12 text-center">
          <p className="text-base font-bold text-ink">No matching stays found</p>
          <p className="text-sm text-muted">Try adjusting your monthly cost, sharing, or food filters.</p>
          <div className="pt-2">
            <Button size="sm" variant="secondary" onClick={resetAll}>
              Show all stays
            </Button>
          </div>
        </Card>
      ) : viewMode === "map" ? (
        <StaysMap stays={visibleStays} college={initialCollege} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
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
  );
}
