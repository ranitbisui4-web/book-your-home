import { z } from "zod";

export type StrikeAction = "warning" | "block_7d" | "ban";

/**
 * Section 6 Community rules:
 * First: warning. Second: 7-day block. Third: ban.
 * Fraud or safety threat: immediate ban.
 */
export function nextStrikeAction(
  currentStrikeCount: number,
  immediateBan: boolean = false
): { strikeNumber: number; action: StrikeAction; blockedUntil: string | null; banned: boolean } {
  if (immediateBan) {
    return {
      strikeNumber: currentStrikeCount + 1,
      action: "ban",
      blockedUntil: null,
      banned: true
    };
  }
  const strikeNumber = currentStrikeCount + 1;
  if (strikeNumber === 1) {
    return { strikeNumber, action: "warning", blockedUntil: null, banned: false };
  }
  if (strikeNumber === 2) {
    const blocked = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    return { strikeNumber, action: "block_7d", blockedUntil: blocked, banned: false };
  }
  return { strikeNumber, action: "ban", blockedUntil: null, banned: true };
}

export const createReportSchema = z.object({
  targetType: z.enum(["listing", "user", "veg_order", "book_listing"]),
  targetId: z.string().min(1),
  reason: z.string().min(3).max(100),
  details: z.string().max(800).optional()
});

export const resolveReportSchema = z.object({
  status: z.enum(["reviewing", "resolved", "dismissed"]),
  resolutionNote: z.string().min(2).max(500),
  issueStrike: z.boolean().default(false),
  immediateBan: z.boolean().default(false)
});

export const createSponsorSchema = z.object({
  title: z.string().min(3).max(80),
  description: z.string().min(5).max(200),
  category: z.enum(["stationery", "tiffin", "cycle", "library", "coaching"]),
  ctaUrl: z.string().min(1).max(300)
});

export const createReviewSchema = z.object({
  targetType: z.enum(["stay", "veg_order", "book_sale"]),
  targetId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional()
});
