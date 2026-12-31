import {
  getServerAdminSupabase,
  getUserScopedSupabase,
  mapPostgresErrorToHttp,
  resolveEntityUuid
} from "./utils";
import { calculateTrueMonthlyCost, evaluateVacancyStatus } from "@/modules/stays";
import { haversineKm } from "@/lib/utils";
import type { StayListing, StayRequest, SafetyCheck } from "@/lib/store/types";

interface ListingJoinRow {
  id: string;
  legacy_id: string | null;
  property_id: string;
  room_id: string;
  rent_monthly: number;
  electricity_monthly: number;
  water_wifi_monthly: number;
  meal_estimate_monthly: number;
  maintenance_monthly: number;
  commute_monthly: number;
  deposit: number;
  broker_fee: number;
  notice_days: number;
  status: StayListing["status"];
  trust_level: StayListing["trustLevel"];
  trust_expires_at: string | null;
  last_vacancy_confirmed_at: string | null;
  odd_price_flag: boolean;
  duplicate_photo_flag: boolean;
  created_at: string;
  properties: {
    id: string;
    owner_id: string;
    college_id: string;
    area_id: string | null;
    title: string;
    title_bn: string | null;
    property_type: StayListing["propertyType"];
    gender_allowed: StayListing["genderAllowed"];
    address: string;
    is_broker: boolean;
    broker_fee: number;
    rules: string[];
    amenities: string[];
    photos: string[];
    profiles?: { full_name: string; phone: string | null } | null;
  };
  rooms: {
    id: string;
    label: string;
    capacity: number;
    has_attached_bath: boolean;
    has_ac: boolean;
    beds: Array<{ id: string; legacy_id: string | null; label: string; is_occupied: boolean }>;
  };
}

function mapListingRow(row: ListingJoinRow, collegeLat = 22.4989, collegeLng = 88.3712): StayListing {
  const p = row.properties;
  const r = row.rooms;
  return {
    id: row.legacy_id ?? row.id,
    ownerId: p.owner_id,
    ownerName: p.profiles?.full_name ?? "Owner",
    ownerPhone: p.profiles?.phone ?? "",
    collegeId: p.college_id,
    areaId: p.area_id ?? "",
    title: p.title,
    titleBn: p.title_bn ?? p.title,
    propertyType: p.property_type,
    genderAllowed: p.gender_allowed,
    address: p.address,
    lat: collegeLat,
    lng: collegeLng,
    distanceKm: haversineKm(collegeLat, collegeLng, collegeLat, collegeLng),
    isBroker: p.is_broker,
    brokerFee: row.broker_fee,
    roomLabel: r.label,
    capacity: r.capacity,
    hasAttachedBath: r.has_attached_bath,
    hasAc: r.has_ac,
    beds: (r.beds ?? []).map((b) => ({
      id: b.legacy_id ?? b.id,
      label: b.label,
      isOccupied: b.is_occupied
    })),
    rentMonthly: row.rent_monthly,
    electricityMonthly: row.electricity_monthly,
    waterWifiMonthly: row.water_wifi_monthly,
    mealEstimateMonthly: row.meal_estimate_monthly,
    maintenanceMonthly: row.maintenance_monthly,
    commuteMonthly: row.commute_monthly,
    deposit: row.deposit,
    noticeDays: row.notice_days,
    rules: p.rules ?? [],
    amenities: p.amenities ?? [],
    photos: p.photos ?? [],
    status: evaluateVacancyStatus(row.status, row.last_vacancy_confirmed_at),
    trustLevel: row.trust_level,
    trustExpiresAt: row.trust_expires_at,
    lastVacancyConfirmedAt: row.last_vacancy_confirmed_at,
    oddPriceFlag: row.odd_price_flag,
    duplicatePhotoFlag: row.duplicate_photo_flag,
    createdAt: row.created_at
  };
}

export async function listStaysSupabase(includeAll: boolean) {
  const client = (await getUserScopedSupabase()) ?? getServerAdminSupabase();
  if (!client) return null;

  let query = client
    .from("listings")
    .select(
      `*, properties!inner(*, profiles(full_name, phone)), rooms!inner(*, beds(*))`
    )
    .order("created_at", { ascending: false });

  if (!includeAll) {
    query = query.in("status", ["live", "unconfirmed"]);
  }

  const [{ data: listings, error }, { data: areas }, { data: colleges }, { data: sponsors }] =
    await Promise.all([
      query,
      client.from("areas").select("*"),
      client.from("colleges").select("*").limit(1),
      client.from("sponsors").select("*").eq("active", true)
    ]);

  if (error) {
    console.error("[CampusNest] listStaysSupabase error:", error.message);
    return null;
  }

  const mappedStays = ((listings ?? []) as unknown as ListingJoinRow[]).map((row) => {
    const s = mapListingRow(row);
    return {
      ...s,
      costBreakdown: calculateTrueMonthlyCost({
        rentMonthly: s.rentMonthly,
        electricityMonthly: s.electricityMonthly,
        waterWifiMonthly: s.waterWifiMonthly,
        mealEstimateMonthly: s.mealEstimateMonthly,
        maintenanceMonthly: s.maintenanceMonthly,
        commuteMonthly: s.commuteMonthly,
        deposit: s.deposit,
        brokerFee: s.brokerFee
      }),
      areaName: areas?.find((a) => a.id === s.areaId)?.name ?? "",
      vacantBedsCount: s.beds.filter((b) => !b.isOccupied).length
    };
  });

  return {
    stays: mappedStays,
    areas: areas ?? [],
    college: colleges?.[0] ?? null,
    sponsors: sponsors ?? []
  };
}

export async function getStayDetailSupabase(
  idOrLegacy: string,
  viewer?: { id: string; roles: string[] } | null
): Promise<{
  stay: StayListing & {
    costBreakdown: ReturnType<typeof calculateTrueMonthlyCost>;
    safetyCheck: SafetyCheck | null;
  };
  reviews: Array<{ id: string; reviewerName: string; rating: number; comment: string }>;
  heldBedIds: string[];
} | { error: string; status: number } | null> {
  const client = (await getUserScopedSupabase()) ?? getServerAdminSupabase();
  if (!client) return null;

  const listingId = await resolveEntityUuid(client, "listings", idOrLegacy);
  if (!listingId) return { error: "Listing not found", status: 404 };

  const { data, error } = await client
    .from("listings")
    .select(`*, properties!inner(*, profiles(full_name, phone)), rooms!inner(*, beds(*))`)
    .eq("id", listingId)
    .maybeSingle();

  if (error || !data) return { error: "Listing not found", status: 404 };
  const stay = mapListingRow(data as unknown as ListingJoinRow);

  // Restrict non-public listings to owner, verifier, or admin
  const isPublic = stay.status === "live" || stay.status === "unconfirmed";
  const isPrivileged = Boolean(
    viewer &&
      (viewer.id === stay.ownerId ||
        viewer.roles.includes("admin") ||
        viewer.roles.includes("verifier"))
  );
  if (!isPublic && !isPrivileged) {
    return { error: "Listing not found", status: 404 };
  }

  const [{ data: chk }, { data: revRows }, { data: holds }] = await Promise.all([
    client
      .from("safety_checks")
      .select("*, profiles(full_name)")
      .eq("listing_id", listingId)
      .order("checked_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    client
      .from("reviews")
      .select("id, rating, comment, profiles(full_name)")
      .eq("target_type", "stay")
      .eq("target_id", listingId),
    client
      .from("stay_requests")
      .select("bed_id")
      .eq("listing_id", listingId)
      .eq("status", "held")
  ]);

  return {
    stay: {
      ...stay,
      costBreakdown: calculateTrueMonthlyCost({
        rentMonthly: stay.rentMonthly,
        electricityMonthly: stay.electricityMonthly,
        waterWifiMonthly: stay.waterWifiMonthly,
        mealEstimateMonthly: stay.mealEstimateMonthly,
        maintenanceMonthly: stay.maintenanceMonthly,
        commuteMonthly: stay.commuteMonthly,
        deposit: stay.deposit,
        brokerFee: stay.brokerFee
      }),
      safetyCheck: chk
        ? {
            id: chk.id as string,
            listingId,
            verifierId: chk.verifier_id as string,
            verifierName: (chk.profiles as { full_name?: string } | null)?.full_name ?? "Verifier",
            exitClear: Boolean(chk.exit_clear),
            electricalSafeVisual: Boolean(chk.electrical_safe_visual),
            lightingAdequate: Boolean(chk.lighting_adequate),
            waterCleanVisual: Boolean(chk.water_clean_visual),
            lockableDoors: Boolean(chk.lockable_doors),
            phoneVerified: true,
            ownerIdChecked: true,
            siteVisited: true,
            notes: (chk.notes as string) ?? "",
            disclaimer: (chk.disclaimer as string) ?? "Visual check only.",
            checkedAt: chk.checked_at as string
          }
        : null
    },
    reviews: (revRows ?? []).map((r) => ({
      id: r.id as string,
      reviewerName: (r.profiles as { full_name?: string } | null)?.full_name ?? "Student",
      rating: r.rating as number,
      comment: (r.comment as string) ?? ""
    })),
    heldBedIds: (holds ?? []).map((h) => h.bed_id as string)
  };
}

export async function createStayRequestSupabase(params: {
  listingIdOrLegacy: string;
  bedIdOrLegacy: string;
  studentId: string;
  message: string;
}): Promise<{ request?: StayRequest; error?: string; status?: number }> {
  const client = await getUserScopedSupabase();
  if (!client) return { error: "Supabase unavailable", status: 503 };

  const listingId = await resolveEntityUuid(client, "listings", params.listingIdOrLegacy);
  const bedId = await resolveEntityUuid(client, "beds", params.bedIdOrLegacy);
  if (!listingId || !bedId) return { error: "Listing or bed not found", status: 404 };

  const { data, error } = await client
    .from("stay_requests")
    .insert({
      listing_id: listingId,
      bed_id: bedId,
      student_id: params.studentId,
      message: params.message,
      status: "pending"
    })
    .select("*")
    .single();

  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }

  return {
    request: {
      id: data.id as string,
      listingId: data.listing_id as string,
      bedId: data.bed_id as string,
      studentId: data.student_id as string,
      studentName: "",
      message: (data.message as string) ?? "",
      status: data.status as StayRequest["status"],
      holdExpiresAt: (data.hold_expires_at as string | null) ?? null,
      createdAt: data.created_at as string
    }
  };
}

export async function acceptStayHoldAtomicSupabase(params: {
  requestIdOrLegacy: string;
  actorId: string;
  holdHours?: number;
}) {
  const admin = getServerAdminSupabase();
  if (!admin) return { error: "Supabase unavailable", status: 503 };
  const requestId = await resolveEntityUuid(admin, "stay_requests", params.requestIdOrLegacy);
  if (!requestId) return { error: "Request not found", status: 404 };

  const { data, error } = await admin.rpc("accept_stay_hold_atomic", {
    p_request_id: requestId,
    p_actor_id: params.actorId,
    p_hold_hours: params.holdHours ?? 48
  });

  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return { request: data };
}

export async function moveInStayAtomicSupabase(params: {
  requestIdOrLegacy: string;
  actorId: string;
}) {
  const admin = getServerAdminSupabase();
  if (!admin) return { error: "Supabase unavailable", status: 503 };
  const requestId = await resolveEntityUuid(admin, "stay_requests", params.requestIdOrLegacy);
  if (!requestId) return { error: "Request not found", status: 404 };

  const { data, error } = await admin.rpc("move_in_stay_atomic", {
    p_request_id: requestId,
    p_actor_id: params.actorId
  });

  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return { request: data };
}
