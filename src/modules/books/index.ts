import { z } from "zod";

export type BookCondition = "like_new" | "good" | "fair";
export type BookListingStatus = "for_sale" | "free" | "reserved" | "sold" | "expired" | "removed";

export const MAX_ACTIVE_BOOK_LISTINGS_PER_STUDENT = 30;
export const BOOK_RESERVATION_HOURS = 48;
export const BOOK_EXPIRY_DAYS = 60;

/**
 * Section 5.4 Price guide:
 * like new: 60% of MRP, good: 45% of MRP, fair: 30% of MRP
 */
export function getSuggestedBookPrice(mrp: number, condition: BookCondition): number {
  const ratio: Record<BookCondition, number> = {
    like_new: 0.6,
    good: 0.45,
    fair: 0.3
  };
  return Math.round(mrp * ratio[condition]);
}

export const CONDITION_LABELS: Record<BookCondition, { en: string; bn: string; pct: string }> = {
  like_new: { en: "Like new", bn: "প্রায় নতুন", pct: "60%" },
  good: { en: "Good", bn: "ভালো", pct: "45%" },
  fair: { en: "Fair", bn: "চলনসই", pct: "30%" }
};

export const createBookListingSchema = z
  .object({
    isbn: z.string().max(20).optional(),
    title: z.string().min(2).max(160),
    author: z.string().min(2).max(120),
    edition: z.string().max(40).optional(),
    mrp: z.number().int().min(10).max(20000),
    course: z.string().min(2).max(60),
    semester: z.number().int().min(1).max(10),
    subject: z.string().min(2).max(80),
    condition: z.enum(["like_new", "good", "fair"]),
    askingPrice: z.number().int().min(0).max(20000),
    isFree: z.boolean().default(false),
    isBundle: z.boolean().default(false),
    bundleNote: z.string().max(200).optional(),
    pickupSpot: z.string().min(3).max(120),
    isOriginalConfirmed: z.literal(true, {
      errorMap: () => ({
        message: "Only original printed books are allowed (no photocopies, pirated copies, PDFs, or library books)."
      })
    })
  })
  .refine((data) => data.isFree || data.askingPrice <= data.mrp, {
    message: "Asking price cannot be more than MRP.",
    path: ["askingPrice"]
  });

export const createWantedBookSchema = z.object({
  title: z.string().min(2).max(160),
  course: z.string().min(2).max(60),
  semester: z.number().int().min(1).max(10),
  subject: z.string().min(2).max(80),
  maxBudget: z.number().int().min(0).max(20000).optional()
});
