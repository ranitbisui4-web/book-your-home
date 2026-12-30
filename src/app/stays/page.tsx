"use client";

import React, { useCallback, useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Map, List, Scale, Share2, ShieldCheck, CheckCircle2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { Button, Card, Input, Select, FormField } from "@/components/ui/primitives";
import { ListingCard, type ListingCardData } from "@/components/ListingCard";
import { StaysMap } from "@/components/StaysMap";
import { SponsorBanner, type SponsorItem } from "@/components/SponsorBanner";

interface StayApiItem extends ListingCardData {
  lat: number;
  lng: number;
}

function StaysSearchContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [maxDistanceKm, setMaxDistanceKm] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [genderAllowed, setGenderAllowed] = useState("");
  const [minTrust, setMinTrust] = useState("");
  const [areaId, setAreaId] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  const [stays, setStays] = useState<StayApiItem[]>([]);
  const [areas, setAreas] = useState<Array<{ id: string; name: string }>>([]);
  const [college, setCollege] = useState({ name: "Jadavpur University", lat: 22.4989, lng: 88.3712 });
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);

  const fetchStays = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (maxDistanceKm) params.set("maxDistanceKm", maxDistanceKm);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (propertyType) params.set("type", propertyType);
    if (genderAllowed) params.set("gender", genderAllowed);
    if (minTrust) params.set("minTrust", minTrust);
    if (areaId) params.set("areaId", areaId);
    const res = await fetch(`/api/stays?${params.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as {
        stays: StayApiItem[];
        areas: Array<{ id: string; name: string }>;
        college: { name: string; lat: number; lng: number };
        sponsors: SponsorItem[];
      };
      setStays(data.stays);
      setAreas(data.areas);
      if (data.college) setCollege(data.college);
      setSponsors(data.sponsors);
    }
    setLoading(false);
  }, [q, maxDistanceKm, maxPrice, propertyType, genderAllowed, minTrust, areaId]);

  useEffect(() => {
    void fetchStays();
  }, [fetchStays]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const handleShareWithParents = async () => {
    const ids = compareIds.length > 0 ? compareIds : stays.slice(0, 3).map((s) => s.id);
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">{t.stays.title}</h1>
          <p className="mt-1 text-sm text-muted">{t.stays.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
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

      {/* Filters (explicitly NO religion or caste filters per Section 5.1) */}
      <Card className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField id="stay-q" label="Area or name">
            <Input
              id="stay-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="e.g. 8B, Surya Sen, Sulekha"
            />
          </FormField>
          <FormField id="stay-area" label="Locality">
            <Select id="stay-area" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
              <option value="">All localities</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField id="stay-dist" label="Max distance from campus">
            <Select id="stay-dist" value={maxDistanceKm} onChange={(e) => setMaxDistanceKm(e.target.value)}>
              <option value="">Any distance</option>
              <option value="0.5">Within 500 m</option>
              <option value="1">Within 1 km</option>
              <option value="2">Within 2 km</option>
              <option value="5">Within 5 km</option>
            </Select>
          </FormField>
          <FormField id="stay-price" label="Max monthly rent (₹)">
            <Input
              id="stay-price"
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="e.g. 4000"
            />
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
              <option value="">Any</option>
              <option value="boys">Boys</option>
              <option value="girls">Girls</option>
            </Select>
          </FormField>
          <FormField id="stay-trust" label="Minimum trust level">
            <Select id="stay-trust" value={minTrust} onChange={(e) => setMinTrust(e.target.value)}>
              <option value="">L0 and above</option>
              <option value="L1">L1 · Phone confirmed</option>
              <option value="L2">L2 · Owner checked</option>
              <option value="L3">L3 · Visited & visual check</option>
            </Select>
          </FormField>
          <div className="flex items-end">
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => {
                setQ("");
                setAreaId("");
                setMaxDistanceKm("");
                setMaxPrice("");
                setPropertyType("");
                setGenderAllowed("");
                setMinTrust("");
              }}
            >
              Reset filters
            </Button>
          </div>
        </div>

        <p className="flex items-center gap-1.5 text-xs text-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          {t.stays.noReligionCaste}
        </p>
      </Card>

      {/* Compare & Parent share bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-primary/25 bg-primary-soft px-4 py-3">
        <div className="text-sm font-medium text-ink">
          <strong>{stays.length}</strong> live/unconfirmed stays found
          {compareIds.length > 0 && (
            <span className="ml-2 text-primary">· {compareIds.length}/4 selected to compare</span>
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

      {/* Results */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-card border border-border bg-surface" />
          ))}
        </div>
      ) : stays.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-base font-semibold text-ink">No matching stays found</p>
          <p className="mt-1 text-sm text-muted">Try increasing the distance or rent limit.</p>
        </Card>
      ) : viewMode === "map" ? (
        <StaysMap stays={stays} college={college} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {stays.map((stay) => (
            <ListingCard
              key={stay.id}
              stay={stay}
              selectedForCompare={compareIds.includes(stay.id)}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      )}

      {sponsors[1] && <SponsorBanner sponsor={sponsors[1]} />}
    </div>
  );
}

export default function StaysPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted">Loading stays...</div>}>
      <StaysSearchContent />
    </Suspense>
  );
}
