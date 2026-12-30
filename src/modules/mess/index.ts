import { z } from "zod";
import { getISTParts } from "@/lib/utils";

export interface MemberDues {
  memberId: string;
  userId: string;
  name: string;
  meals: number;
  mealCost: number;
  fixedShare: number;
  alreadySpent: number;
  dues: number;
}

export interface MessStatement {
  messId: string;
  monthKey: string;
  totalSpending: number;
  totalMeals: number;
  mealRate: number;
  fixedCostMonthly: number;
  fixedCostPerMember: number;
  locked: boolean;
  members: MemberDues[];
}

/**
 * Section 5.2 Formula:
 * Meal rate = total market spending ÷ total meals
 * Member's dues = meals × meal rate + share of fixed costs − money already spent for the mess
 *
 * Example from PDF:
 * ₹12,000 ÷ 300 meals = ₹40/meal
 * Member with 60 meals, ₹1,000 fixed share, ₹3,000 spent -> 60*40 + 1000 - 3000 = ₹400
 */
export function calculateMessStatement(input: {
  messId: string;
  monthKey: string;
  fixedCostMonthly: number;
  locked: boolean;
  members: Array<{
    memberId: string;
    userId: string;
    name: string;
    meals: number;
    alreadySpent: number;
  }>;
  totalSpending: number;
}): MessStatement {
  const totalMeals = input.members.reduce((sum, m) => sum + m.meals, 0);
  const mealRate =
    totalMeals > 0 ? Math.round((input.totalSpending / totalMeals) * 100) / 100 : 0;
  const fixedCostPerMember =
    input.members.length > 0
      ? Math.round((input.fixedCostMonthly / input.members.length) * 100) / 100
      : 0;

  const members: MemberDues[] = input.members.map((m) => {
    const mealCost = Math.round(m.meals * mealRate * 100) / 100;
    const dues = Math.round((mealCost + fixedCostPerMember - m.alreadySpent) * 100) / 100;
    return {
      memberId: m.memberId,
      userId: m.userId,
      name: m.name,
      meals: m.meals,
      mealCost,
      fixedShare: fixedCostPerMember,
      alreadySpent: m.alreadySpent,
      dues
    };
  });

  return {
    messId: input.messId,
    monthKey: input.monthKey,
    totalSpending: input.totalSpending,
    totalMeals,
    mealRate,
    fixedCostMonthly: input.fixedCostMonthly,
    fixedCostPerMember,
    locked: input.locked,
    members
  };
}

/**
 * Section 5.2 rule: Mark tomorrow's meals by 10 pm (IST).
 * After 10 pm only the mess manager can change tomorrow's meal marks.
 */
export function canStudentEditMealDate(
  mealDate: string,
  now: Date = new Date()
): boolean {
  const { dateKey, hour } = getISTParts(now);
  if (mealDate < dateKey) return false;
  if (mealDate === dateKey) return false;
  // For tomorrow specifically: lock at 22:00 IST today
  const [y, m, d] = dateKey.split("-").map(Number);
  const tomorrowDt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + 1));
  const tomorrowKey = tomorrowDt.toISOString().slice(0, 10);
  if (mealDate === tomorrowKey && hour >= 22) {
    return false;
  }
  return true;
}

export const markMealSchema = z.object({
  messId: z.string().min(1),
  memberId: z.string().min(1),
  mealDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  breakfast: z.number().min(0).max(5),
  lunch: z.number().min(0).max(5),
  dinner: z.number().min(0).max(5)
});

export const addExpenseSchema = z.object({
  messId: z.string().min(1),
  amount: z.number().int().min(1).max(200000),
  description: z.string().min(2).max(200),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  billPhotoUrl: z.string().max(500).optional()
});

export const closeMonthSchema = z.object({
  messId: z.string().min(1),
  monthKey: z.string().regex(/^\d{4}-\d{2}$/)
});
