import { describe, it, expect } from "vitest";
import {
  calculateTrueMonthlyCost,
  detectOddPrice,
  evaluateVacancyStatus
} from "@/modules/stays";
import { calculateMessStatement, canStudentEditMealDate } from "@/modules/mess";
import {
  isBeforeVegCutoff,
  isMarketPriceAlertNeeded,
  verifyDeliveryCode,
  canReportVegProblem
} from "@/modules/veg";
import {
  createBookListingSchema,
  getSuggestedBookPrice
} from "@/modules/books";
import { nextStrikeAction } from "@/modules/reports";
import { checkRateLimit, resetRateLimitsForTest } from "@/lib/security/rate-limit";

describe("CampusNest domain rules & acceptance test cases (Section 9.3)", () => {
  it("TC-03: True monthly cost equals sum of its parts", () => {
    const cost = calculateTrueMonthlyCost({
      rentMonthly: 2400,
      electricityMonthly: 350,
      waterWifiMonthly: 200,
      mealEstimateMonthly: 1800,
      maintenanceMonthly: 100,
      commuteMonthly: 300,
      deposit: 4800,
      brokerFee: 1000
    });
    expect(cost.totalMonthly).toBe(5150);
    expect(cost.moveInTotal).toBe(8200);
  });

  it("TC-05: Owner silent for 5 days -> unconfirmed; 10 days -> hidden", () => {
    const now = new Date("2027-06-15T10:00:00Z");
    const fourDaysAgo = new Date("2027-06-11T12:00:00Z").toISOString();
    const sixDaysAgo = new Date("2027-06-09T09:00:00Z").toISOString();
    const elevenDaysAgo = new Date("2027-06-04T09:00:00Z").toISOString();

    expect(evaluateVacancyStatus("live", fourDaysAgo, now)).toBe("live");
    expect(evaluateVacancyStatus("live", sixDaysAgo, now)).toBe("unconfirmed");
    expect(evaluateVacancyStatus("live", elevenDaysAgo, now)).toBe("hidden");
  });

  it("Odd price detection flags suspiciously low or high rents", () => {
    expect(detectOddPrice(900, 3000)).toBe(true);
    expect(detectOddPrice(2800, 3000)).toBe(false);
    expect(detectOddPrice(9000, 3000)).toBe(true);
  });

  it("TC-06: Mess month close matches exact PDF formula example", () => {
    // PDF Section 5.2 example: ₹12,000 / 300 meals = ₹40/meal
    // Member with 60 meals, ₹1,000 fixed share, ₹3,000 spent -> owes ₹400
    const stmt = calculateMessStatement({
      messId: "mess_1",
      monthKey: "2027-05",
      fixedCostMonthly: 3000,
      locked: true,
      totalSpending: 12000,
      members: [
        { memberId: "u1", userId: "u1", name: "Arjun", meals: 60, alreadySpent: 3000 },
        { memberId: "u2", userId: "u2", name: "Priya", meals: 120, alreadySpent: 4800 },
        { memberId: "u3", userId: "u3", name: "Rohan", meals: 120, alreadySpent: 4200 }
      ]
    });
    expect(stmt.totalMeals).toBe(300);
    expect(stmt.mealRate).toBe(40);
    expect(stmt.fixedCostPerMember).toBe(1000);
    expect(stmt.members[0]?.dues).toBe(400);
  });

  it("Mess meal 10 pm IST cutoff locks tomorrow after 22:00", () => {
    const before10pm = new Date("2027-05-10T21:45:00+05:30");
    const after10pm = new Date("2027-05-10T22:05:00+05:30");
    expect(canStudentEditMealDate("2027-05-11", before10pm)).toBe(true);
    expect(canStudentEditMealDate("2027-05-11", after10pm)).toBe(false);
  });

  it("TC-07: Vegetable order at 8:59 pm accepted, 9:01 pm refused (IST)", () => {
    const at859pm = new Date("2027-09-10T20:59:00+05:30");
    const at901pm = new Date("2027-09-10T21:01:00+05:30");
    expect(isBeforeVegCutoff(at859pm)).toBe(true);
    expect(isBeforeVegCutoff(at901pm)).toBe(false);
  });

  it("Vegetable >15% market price alert & 2-hour problem window", () => {
    expect(isMarketPriceAlertNeeded(40, 46)).toBe(false);
    expect(isMarketPriceAlertNeeded(40, 47)).toBe(true);
    const deliveredAt = new Date("2027-09-11T08:00:00+05:30").toISOString();
    expect(canReportVegProblem(deliveredAt, new Date("2027-09-11T09:30:00+05:30"))).toBe(true);
    expect(canReportVegProblem(deliveredAt, new Date("2027-09-11T10:30:00+05:30"))).toBe(false);
  });

  it("TC-08: Wrong delivery code fails verification", () => {
    expect(verifyDeliveryCode("4821", "4821")).toBe(true);
    expect(verifyDeliveryCode("4821", "0000")).toBe(false);
    expect(verifyDeliveryCode("4821", "")).toBe(false);
  });

  it("TC-09: Book listed above MRP is refused; price guide matches 60%/45%/30%", () => {
    expect(getSuggestedBookPrice(1000, "like_new")).toBe(600);
    expect(getSuggestedBookPrice(1000, "good")).toBe(450);
    expect(getSuggestedBookPrice(1000, "fair")).toBe(300);

    const invalidAboveMrp = createBookListingSchema.safeParse({
      title: "Algorithms",
      author: "CLRS",
      mrp: 800,
      course: "B.Tech CSE",
      semester: 3,
      subject: "DSA",
      condition: "good",
      askingPrice: 950,
      isFree: false,
      isBundle: false,
      pickupSpot: "Central Library",
      isOriginalConfirmed: true
    });
    expect(invalidAboveMrp.success).toBe(false);
  });

  it("Three-strike community policy escalates warning -> 7d block -> ban", () => {
    expect(nextStrikeAction(0).action).toBe("warning");
    expect(nextStrikeAction(1).action).toBe("block_7d");
    expect(nextStrikeAction(2).action).toBe("ban");
    expect(nextStrikeAction(0, true).banned).toBe(true);
  });

  it("Rate limiter enforces max requests inside window", () => {
    resetRateLimitsForTest();
    const now = 1_700_000_000_000;
    expect(checkRateLimit("test:ip", 2, 1000, now).allowed).toBe(true);
    expect(checkRateLimit("test:ip", 2, 1000, now + 100).allowed).toBe(true);
    const blocked = checkRateLimit("test:ip", 2, 1000, now + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(checkRateLimit("test:ip", 2, 1000, now + 1500).allowed).toBe(true);
  });
});
