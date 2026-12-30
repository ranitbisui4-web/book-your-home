import { z } from "zod";
import { getISTParts } from "@/lib/utils";

export const VEG_MIN_ORDER = 150;
export const VEG_DELIVERY_FEE = 10;
export const VEG_PRICE_ALERT_THRESHOLD = 0.15; // >15% above board requires asking student
export const VEG_PROBLEM_WINDOW_HOURS = 2;
export const VEG_MAX_UNPAID_ORDERS = 2;
export const VEG_CUTOFF_HOUR = 21; // 9:00 pm IST
export const VEG_PARTNER_GUARANTEE = 200;

export type VegOrderStatus =
  | "placed"
  | "locked"
  | "on_the_way"
  | "delivered"
  | "problem"
  | "cancelled";

/**
 * TC-07: Order at 8:59 pm -> accepted. Order at 9:01 pm -> refused.
 * Evaluated in Asia/Kolkata timezone.
 */
export function isBeforeVegCutoff(now: Date = new Date()): boolean {
  const { hour } = getISTParts(now);
  return hour < VEG_CUTOFF_HOUR;
}

export function isMarketPriceAlertNeeded(boardPrice: number, actualPrice: number): boolean {
  if (boardPrice <= 0) return false;
  return actualPrice > boardPrice * (1 + VEG_PRICE_ALERT_THRESHOLD);
}

export function canReportVegProblem(deliveredAtIso: string | null, now: Date = new Date()): boolean {
  if (!deliveredAtIso) return false;
  const elapsedHours = (now.getTime() - new Date(deliveredAtIso).getTime()) / (1000 * 60 * 60);
  return elapsedHours <= VEG_PROBLEM_WINDOW_HOURS;
}

export function verifyDeliveryCode(expected: string, provided: string): boolean {
  return expected.trim().length > 0 && expected.trim() === provided.trim();
}

export const publishPriceSchema = z.object({
  priceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  prices: z
    .array(
      z.object({
        vegItemId: z.string().min(1),
        pricePerUnit: z.number().int().min(1).max(2000),
        available: z.boolean().default(true)
      })
    )
    .min(1)
});

export const placeVegOrderSchema = z.object({
  items: z
    .array(
      z.object({
        vegItemId: z.string().min(1),
        quantity: z.number().min(0.5).max(25)
      })
    )
    .min(1),
  paymentMethod: z.enum(["cash", "upi"]).default("cash"),
  outOfStockPref: z.enum(["replace", "skip"]).default("skip"),
  isStandingWeekly: z.boolean().default(false),
  messId: z.string().optional(),
  gateNote: z.string().max(160).optional(),
  simulatedTimeIso: z.string().optional() // Only honoured when explicitly flagged in demo/test mode
});

export const confirmVegDeliverySchema = z.object({
  deliveryCode: z.string().min(4).max(8),
  markPaid: z.boolean().default(true)
});

export const reportVegProblemSchema = z.object({
  note: z.string().min(4).max(400),
  photoUrl: z.string().max(500).optional()
});
