import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole, isUserBlocked } from "@/lib/auth/session";
import {
  calculateTrueMonthlyCost,
  createStaySchema,
  detectOddPrice,
  evaluateVacancyStatus
} from "@/modules/stays";
import { generateId, haversineKm } from "@/lib/utils";

export async function GET(req: Request) {
  const db = getDB();
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const maxDistanceKm = url.searchParams.get("maxDistanceKm")
    ? Number(url.searchParams.get("maxDistanceKm"))
    : null;
  const maxPrice = url.searchParams.get("maxPrice")
    ? Number(url.searchParams.get("maxPrice"))
    : null;
  const propertyType = url.searchParams.get("type") ?? "";
  const genderAllowed = url.searchParams.get("gender") ?? "";
  const minTrust = url.searchParams.get("minTrust") ?? "";
  const areaId = url.searchParams.get("areaId") ?? "";
  const includeAll = url.searchParams.get("includeAll") === "true";

  const user = await getCurrentUser();
  const isPrivileged = includeAll && (hasRole(user, "admin") || hasRole(user, "verifier") || hasRole(user, "owner"));

  const trustRank: Record<string, number> = { L0: 0, L1: 1, L2: 2, L3: 3 };

  let stays = db.stays.map((s) => {
    // Evaluate live staleness status dynamically
    const evaluated = evaluateVacancyStatus(s.status, s.lastVacancyConfirmedAt);
    return {
      ...s,
      status: evaluated,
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
      safetyCheck: db.safetyChecks.find((c) => c.listingId === s.id) ?? null,
      areaName: db.areas.find((a) => a.id === s.areaId)?.name ?? "",
      vacantBedsCount: s.beds.filter((b) => !b.isOccupied).length
    };
  });

  if (!isPrivileged) {
    stays = stays.filter((s) => s.status === "live" || s.status === "unconfirmed");
  }

  if (q) {
    stays = stays.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.titleBn.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.areaName.toLowerCase().includes(q)
    );
  }
  if (areaId) {
    stays = stays.filter((s) => s.areaId === areaId);
  }
  if (propertyType) {
    stays = stays.filter((s) => s.propertyType === propertyType);
  }
  if (genderAllowed && genderAllowed !== "any") {
    stays = stays.filter((s) => s.genderAllowed === genderAllowed || s.genderAllowed === "any");
  }
  if (maxDistanceKm !== null && !Number.isNaN(maxDistanceKm)) {
    stays = stays.filter((s) => s.distanceKm <= maxDistanceKm);
  }
  if (maxPrice !== null && !Number.isNaN(maxPrice)) {
    // Filter by true monthly rent + core base if user searches under budget
    stays = stays.filter((s) => s.rentMonthly <= maxPrice);
  }
  if (minTrust && minTrust in trustRank) {
    stays = stays.filter((s) => (trustRank[s.trustLevel] ?? 0) >= (trustRank[minTrust] ?? 0));
  }

  // Record anonymized search demand for owner insights (Section 5.1)
  if ((areaId || maxPrice || propertyType) && !isPrivileged) {
    db.searchDemand.push({
      areaId: areaId || "area_8b",
      maxRent: maxPrice ?? 4000,
      propertyType: propertyType || "all",
      createdAt: new Date().toISOString()
    });
    if (db.searchDemand.length > 200) db.searchDemand = db.searchDemand.slice(-200);
    saveDB(db);
  }

  return NextResponse.json({
    stays,
    areas: db.areas,
    college: db.colleges[0],
    sponsors: db.sponsors.filter((sp) => sp.active)
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  if (!hasRole(user, "owner") && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Only owners or admins can create listings." }, { status: 403 });
  }
  if (isUserBlocked(user)) {
    return NextResponse.json({ error: "Your account is currently blocked from posting." }, { status: 403 });
  }

  const body: unknown = await req.json();
  const parsed = createStaySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid listing data" },
      { status: 400 }
    );
  }

  const db = getDB();
  const college = db.colleges[0]!;
  const distanceKm = haversineKm(college.lat, college.lng, parsed.data.lat, parsed.data.lng);

  // Odd price detection against area median
  const peerRents = db.stays
    .filter((s) => s.areaId === parsed.data.areaId)
    .map((s) => s.rentMonthly)
    .sort((a, b) => a - b);
  const median =
    peerRents.length > 0 ? (peerRents[Math.floor(peerRents.length / 2)] ?? 3000) : 3000;
  const oddPriceFlag = detectOddPrice(parsed.data.rentMonthly, median);

  // Duplicate photo check
  const existingPhotos = new Set(db.stays.flatMap((s) => s.photos));
  const duplicatePhotoFlag = parsed.data.photos.some((p) => p && existingPhotos.has(p));

  const newStay = {
    id: generateId("stay"),
    ownerId: user.id,
    ownerName: user.fullName,
    ownerPhone: user.phone,
    collegeId: college.id,
    areaId: parsed.data.areaId,
    title: parsed.data.title,
    titleBn: parsed.data.titleBn ?? parsed.data.title,
    propertyType: parsed.data.propertyType,
    genderAllowed: parsed.data.genderAllowed,
    address: parsed.data.address,
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    distanceKm,
    isBroker: parsed.data.isBroker,
    brokerFee: parsed.data.isBroker ? parsed.data.brokerFee : 0,
    roomLabel: parsed.data.roomLabel,
    capacity: parsed.data.capacity,
    hasAttachedBath: parsed.data.hasAttachedBath,
    hasAc: parsed.data.hasAc,
    beds: parsed.data.bedLabels.map((label) => ({
      id: generateId("bed"),
      label,
      isOccupied: false
    })),
    rentMonthly: parsed.data.rentMonthly,
    electricityMonthly: parsed.data.electricityMonthly,
    waterWifiMonthly: parsed.data.waterWifiMonthly,
    mealEstimateMonthly: parsed.data.mealEstimateMonthly,
    maintenanceMonthly: parsed.data.maintenanceMonthly,
    commuteMonthly: parsed.data.commuteMonthly,
    deposit: parsed.data.deposit,
    noticeDays: parsed.data.noticeDays,
    rules: parsed.data.rules,
    amenities: parsed.data.amenities,
    photos:
      parsed.data.photos.length > 0
        ? parsed.data.photos
        : ["https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=900&q=70"],
    status: "pending" as const, // Section 5.1: Listing goes live only after admin approval
    trustLevel: "L0" as const,
    trustExpiresAt: null,
    lastVacancyConfirmedAt: new Date().toISOString(),
    oddPriceFlag,
    duplicatePhotoFlag,
    createdAt: new Date().toISOString()
  };

  db.stays.unshift(newStay);
  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: "STAY_LISTING_SUBMITTED",
    entityType: "listing",
    entityId: newStay.id,
    metadata: { oddPriceFlag, duplicatePhotoFlag, isBroker: newStay.isBroker }
  });
  saveDB(db);

  return NextResponse.json({ stay: newStay }, { status: 201 });
}
