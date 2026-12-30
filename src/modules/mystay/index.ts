import { z } from "zod";

export const createConditionReportSchema = z.object({
  propertyId: z.string().min(1),
  phase: z.enum(["move_in", "move_out"]),
  depositAmount: z.number().int().min(0).max(200000),
  noticeDays: z.number().int().min(0).max(180),
  termsSummary: z.string().min(5).max(800),
  photos: z.array(z.string().max(500)).min(1).max(10)
});

export const createRentReceiptSchema = z.object({
  propertyId: z.string().min(1),
  monthLabel: z.string().min(3).max(40),
  amount: z.number().int().min(100).max(100000),
  paymentMethod: z.enum(["upi", "cash"]),
  upiReference: z.string().max(60).optional()
});

export const createComplaintSchema = z.object({
  propertyId: z.string().min(1),
  title: z.string().min(3).max(100),
  description: z.string().min(5).max(800),
  photos: z.array(z.string().max(500)).max(6).default([])
});

export const updateComplaintSchema = z.object({
  status: z.enum(["open", "acknowledged", "in_progress", "resolved"]),
  ownerResponse: z.string().max(500).optional()
});
