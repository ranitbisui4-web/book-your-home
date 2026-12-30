import { z } from "zod";

export type TrustLevel = "L0" | "L1" | "L2" | "L3";
export type StayListingStatus = "pending" | "live" | "unconfirmed" | "hidden" | "rejected";
export type StayRequestStatus = "pending" | "held" | "refused" | "expired" | "withdrawn" | "moved_in";

export interface CostBreakdown {
  rentMonthly: number;
  electricityMonthly: number;
  waterWifiMonthly: number;
  mealEstimateMonthly: number;
  maintenanceMonthly: number;
  commuteMonthly: number;
  totalMonthly: number;
  deposit: number;
  brokerFee: number;
  moveInTotal: number;
}

export function calculateTrueMonthlyCost(input: {
  rentMonthly: number;
  electricityMonthly: number;
  waterWifiMonthly: number;
  mealEstimateMonthly: number;
  maintenanceMonthly: number;
  commuteMonthly: number;
  deposit: number;
  brokerFee: number;
}): CostBreakdown {
  const totalMonthly =
    input.rentMonthly +
    input.electricityMonthly +
    input.waterWifiMonthly +
    input.mealEstimateMonthly +
    input.maintenanceMonthly +
    input.commuteMonthly;

  return {
    ...input,
    totalMonthly,
    moveInTotal: input.deposit + input.rentMonthly + input.brokerFee
  };
}

export const TRUST_LEVEL_META: Record<
  TrustLevel,
  {
    code: TrustLevel;
    labelEn: string;
    labelBn: string;
    descriptionEn: string;
    descriptionBn: string;
    rank: number;
  }
> = {
  L0: {
    code: "L0",
    labelEn: "Submitted, not verified",
    labelBn: "জমা হয়েছে, অযাচাইকৃত",
    descriptionEn: "Submitted by owner or broker. Phone and property have not been checked yet.",
    descriptionBn: "মালিক বা ব্রোকার জমা দিয়েছেন। ফোন ও বাসা এখনো যাচাই হয়নি।",
    rank: 0
  },
  L1: {
    code: "L1",
    labelEn: "Phone confirmed",
    labelBn: "ফোন নিশ্চিত",
    descriptionEn: "Owner phone number confirmed by the CampusNest team.",
    descriptionBn: "ক্যাম্পাসনেস্ট টিম মালিকের ফোন নম্বর নিশ্চিত করেছে।",
    rank: 1
  },
  L2: {
    code: "L2",
    labelEn: "Owner identity checked",
    labelBn: "মালিকের পরিচয় যাচাইকৃত",
    descriptionEn: "Owner identity confirmed offline (no Aadhaar copies stored).",
    descriptionBn: "মালিকের পরিচয় অফলাইনে যাচাই করা হয়েছে (আধার কপি সংরক্ষণ করা হয় না)।",
    rank: 2
  },
  L3: {
    code: "L3",
    labelEn: "Property visited, visual check",
    labelBn: "পরিদর্শন ও দৃশ্যমান যাচাই",
    descriptionEn:
      "Field verifier visited in person. Visual safety check only — not a structural safety certificate.",
    descriptionBn:
      "ফিল্ড ভেরিফায়ার সরেজমিনে দেখেছেন। এটি শুধু দৃশ্যমান নিরাপত্তা যাচাই — কাঠামোগত সনদ নয়।",
    rank: 3
  }
};

export function evaluateVacancyStatus(
  currentStatus: StayListingStatus,
  lastConfirmedAt: string | null,
  now: Date = new Date()
): StayListingStatus {
  if (currentStatus !== "live" && currentStatus !== "unconfirmed") {
    return currentStatus;
  }
  if (!lastConfirmedAt) return "unconfirmed";
  const ageDays = (now.getTime() - new Date(lastConfirmedAt).getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays >= 10) return "hidden";
  if (ageDays >= 5) return "unconfirmed";
  return "live";
}

export function detectOddPrice(rentMonthly: number, areaMedianRent: number): boolean {
  if (areaMedianRent <= 0) return false;
  return rentMonthly < areaMedianRent * 0.45 || rentMonthly > areaMedianRent * 2.5;
}

export const createStaySchema = z.object({
  title: z.string().min(4).max(100),
  titleBn: z.string().max(120).optional(),
  areaId: z.string().min(1),
  propertyType: z.enum(["mess", "pg", "hostel", "flat"]),
  genderAllowed: z.enum(["boys", "girls", "any"]),
  address: z.string().min(6).max(200),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  isBroker: z.boolean().default(false),
  brokerFee: z.number().int().min(0).max(50000).default(0),
  roomLabel: z.string().min(1).max(60),
  capacity: z.number().int().min(1).max(8),
  bedLabels: z.array(z.string().min(1).max(30)).min(1).max(8),
  rentMonthly: z.number().int().min(500).max(100000),
  electricityMonthly: z.number().int().min(0).max(20000).default(0),
  waterWifiMonthly: z.number().int().min(0).max(10000).default(0),
  mealEstimateMonthly: z.number().int().min(0).max(20000).default(0),
  maintenanceMonthly: z.number().int().min(0).max(10000).default(0),
  commuteMonthly: z.number().int().min(0).max(10000).default(0),
  deposit: z.number().int().min(0).max(200000).default(0),
  noticeDays: z.number().int().min(0).max(180).default(30),
  rules: z.array(z.string().max(120)).default([]),
  amenities: z.array(z.string().max(60)).default([]),
  photos: z.array(z.string().max(500)).default([]),
  hasAttachedBath: z.boolean().default(false),
  hasAc: z.boolean().default(false)
});

export const createStayRequestSchema = z.object({
  bedId: z.string().min(1),
  message: z.string().max(400).optional()
});

export const stayRequestActionSchema = z.object({
  action: z.enum(["accept", "refuse", "withdraw", "move_in"])
});

export const safetyCheckSchema = z.object({
  listingId: z.string().min(1),
  trustLevel: z.enum(["L1", "L2", "L3"]),
  exitClear: z.boolean(),
  electricalSafeVisual: z.boolean(),
  lightingAdequate: z.boolean(),
  waterCleanVisual: z.boolean(),
  lockableDoors: z.boolean(),
  phoneVerified: z.boolean().default(true),
  ownerIdChecked: z.boolean().default(false),
  siteVisited: z.boolean().default(false),
  notes: z.string().max(500).optional()
});

export const HOLD_DURATION_HOURS = 48;
export const CONTACT_SAFETY_LABEL_EN = "See the room before you pay";
export const CONTACT_SAFETY_LABEL_BN = "টাকা দেওয়ার আগে ঘর দেখে নিন";
