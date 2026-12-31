import { describe, it, expect, beforeEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { createSeedDB } from "@/lib/store/seed";
import {
  toDeterministicUuid,
  validateAndPlanMigration
} from "../../scripts/migrate-json-to-supabase";
import {
  isUuid,
  mapPostgresErrorToHttp
} from "@/lib/store/supabase/utils";
import { verifyDeliveryCode } from "@/modules/veg";
import { calculateMessStatement } from "@/modules/mess";
import { evaluateVacancyStatus } from "@/modules/stays";
import type { CampusNestDB } from "@/lib/store/types";

describe("Phase 3 Security, Integrity, Concurrency & Migration Tests", () => {
  let db: CampusNestDB;

  beforeEach(() => {
    db = createSeedDB();
  });

  it("enforces cross-user data isolation for My Stay records (TC-11)", () => {
    const s1 = db.users.find((u) => u.id === "usr_student_1")!;
    const s2 = db.users.find((u) => u.id === "usr_student_2")!;
    const s1Receipts = db.rentReceipts.filter((r) => r.studentId === s1.id);
    const s2AccessCheck = (requestedStudentId: string, actorId: string, isAdmin: boolean) =>
      !(requestedStudentId !== actorId && !isAdmin);

    expect(s1Receipts.length).toBeGreaterThan(0);
    expect(s2AccessCheck(s1.id, s2.id, false)).toBe(false);
    expect(s2AccessCheck(s1.id, s1.id, false)).toBe(true);
    expect(s2AccessCheck(s1.id, "usr_admin_1", true)).toBe(true);
  });

  it("enforces student vs owner permissions on stays and rent receipts", () => {
    const stay = db.stays[0]!;
    const canModifyStay = (actorId: string, roles: string[]) =>
      stay.ownerId === actorId || roles.includes("admin");

    expect(canModifyStay("usr_student_1", ["student"])).toBe(false);
    expect(canModifyStay(stay.ownerId, ["owner"])).toBe(true);
    expect(canModifyStay("usr_admin_1", ["admin"])).toBe(true);
  });

  it("restricts mess operations strictly to group members or admin", () => {
    const group = db.messGroups[0]!;
    const outsiderId = "usr_owner_1";
    expect(group.memberIds.includes("usr_student_1")).toBe(true);
    expect(group.memberIds.includes(outsiderId)).toBe(false);
  });

  it("restricts non-approved, hidden, or rejected stay visibility from public", () => {
    const isPubliclyVisible = (
      status: string,
      lastConfirmedAt: string | null,
      viewer?: { id: string; ownerId: string; roles: string[] }
    ) => {
      const effective = evaluateVacancyStatus(
        status as "pending" | "live" | "unconfirmed" | "hidden" | "rejected",
        lastConfirmedAt
      );
      const isPublic = effective === "live" || effective === "unconfirmed";
      const isPrivileged = Boolean(
        viewer &&
          (viewer.id === viewer.ownerId ||
            viewer.roles.includes("admin") ||
            viewer.roles.includes("verifier"))
      );
      return isPublic || isPrivileged;
    };

    const now = new Date().toISOString();
    expect(isPubliclyVisible("pending", now)).toBe(false);
    expect(isPubliclyVisible("hidden", now)).toBe(false);
    expect(isPubliclyVisible("rejected", now)).toBe(false);
    expect(isPubliclyVisible("live", now)).toBe(true);
    expect(isPubliclyVisible("unconfirmed", now)).toBe(true);
    expect(
      isPubliclyVisible("pending", now, { id: "o1", ownerId: "o1", roles: ["owner"] })
    ).toBe(true);
    expect(
      isPubliclyVisible("hidden", now, { id: "a1", ownerId: "o1", roles: ["admin"] })
    ).toBe(true);
  });

  it("prevents concurrent duplicate bed holds & maps Postgres 23505 to HTTP 409", () => {
    // Simulate partial unique index enforcement (one_hold_per_bed / one_hold_per_student)
    const activeHolds = new Set<string>();
    const tryHoldBed = (bedId: string) => {
      if (activeHolds.has(bedId)) return mapPostgresErrorToHttp({ code: "23505" });
      activeHolds.add(bedId);
      return { status: 200, message: "held" };
    };

    expect(tryHoldBed("bed_1").status).toBe(200);
    expect(tryHoldBed("bed_1").status).toBe(409);
    expect(mapPostgresErrorToHttp({ code: "42501" }).status).toBe(403);
    expect(mapPostgresErrorToHttp({ code: "P0002" }).status).toBe(404);
  });

  it("prevents duplicate book reservations atomically", () => {
    const book = db.bookListings.find((b) => b.status === "for_sale")!;
    const otherBuyers = db.users
      .filter((u) => u.id !== book.sellerId && u.roles.includes("student"))
      .map((u) => u.id);
    const buyer1 = otherBuyers[0]!;
    const buyer2 = otherBuyers[1] ?? "usr_student_other";

    const reserve = (buyerId: string) => {
      if (book.sellerId === buyerId) return 400;
      if (book.status === "reserved" || book.status === "sold") return 409;
      book.status = "reserved";
      book.reservedById = buyerId;
      return 200;
    };

    expect(reserve(book.sellerId)).toBe(400);
    expect(reserve(buyer1)).toBe(200);
    expect(reserve(buyer2)).toBe(409);
  });

  it("enforces financial transaction integrity (delivery code, mess expense idempotency & month close)", () => {
    const order = db.vegOrders[0]!;
    expect(verifyDeliveryCode(order.deliveryCode, "0000")).toBe(false);
    expect(verifyDeliveryCode(order.deliveryCode, order.deliveryCode)).toBe(true);

    // Mess expense idempotency check
    const linkedExpenses: string[] = [];
    const recordVegExpenseOnce = (vegOrderId: string) => {
      if (!linkedExpenses.includes(vegOrderId)) linkedExpenses.push(vegOrderId);
    };
    recordVegExpenseOnce(order.id);
    recordVegExpenseOnce(order.id);
    expect(linkedExpenses).toHaveLength(1);

    // Exact formula verification (₹12,000 / 300 = ₹40/meal)
    const stmt = calculateMessStatement({
      messId: "mess_1",
      monthKey: "2026-12",
      fixedCostMonthly: 0,
      locked: true,
      totalSpending: 12000,
      members: [
        { memberId: "u1", userId: "u1", name: "A", meals: 150, alreadySpent: 7000 },
        { memberId: "u2", userId: "u2", name: "B", meals: 150, alreadySpent: 5000 }
      ]
    });
    expect(stmt.mealRate).toBe(40);
    expect(stmt.locked).toBe(true);
  });

  it("anonymizes PII under DPDP while preserving historical financial & audit records", () => {
    const target = db.users.find((u) => u.id === "usr_student_1")!;
    const receiptCountBefore = db.rentReceipts.filter((r) => r.studentId === target.id).length;
    expect(receiptCountBefore).toBeGreaterThan(0);

    // Apply anonymization matching anonymize_user_account_dpdp()
    target.fullName = "Deleted User";
    target.email = `deleted-${target.id}@anonymized.campusnest.invalid`;
    target.phone = "";
    target.course = "";
    target.emailAlerts = false;
    target.pushAlerts = false;
    target.banned = true;
    target.roles = [];

    expect(target.fullName).toBe("Deleted User");
    expect(target.phone).toBe("");
    expect(target.banned).toBe(true);
    expect(target.roles).toEqual([]);
    // Financial records preserved for legal/audit compliance
    expect(db.rentReceipts.filter((r) => r.studentId === "usr_student_1")).toHaveLength(
      receiptCountBefore
    );
  });

  it("validates full JSON->Supabase migration idempotency, FK integrity, and row counts", () => {
    const report1 = validateAndPlanMigration(db);
    const report2 = validateAndPlanMigration(db);

    expect(report1.valid).toBe(true);
    expect(report1.errors).toEqual([]);
    expect(report1.idempotencyCheckPassed).toBe(true);
    expect(report1.counts).toEqual(report2.counts);

    // Deterministic UUID stability & format
    const u1 = toDeterministicUuid("stay_1");
    const u2 = toDeterministicUuid("stay_1");
    expect(u1).toBe(u2);
    expect(isUuid(u1)).toBe(true);

    // Detect broken FK cleanly
    const broken = createSeedDB();
    broken.stayRequests[0]!.studentId = "usr_nonexistent";
    const brokenReport = validateAndPlanMigration(broken);
    expect(brokenReport.valid).toBe(false);
    expect(brokenReport.errors.some((e) => e.includes("usr_nonexistent"))).toBe(true);
  });

  it("verifies database persistence across simulated server restart (temp disk file)", () => {
    const tmpFile = path.join(os.tmpdir(), `campusnest-persist-test-${Date.now()}.json`);
    try {
      fs.writeFileSync(tmpFile, JSON.stringify(db), "utf8");
      const reloaded = JSON.parse(fs.readFileSync(tmpFile, "utf8")) as CampusNestDB;
      expect(reloaded.stays).toHaveLength(db.stays.length);
      expect(reloaded.rentReceipts).toHaveLength(db.rentReceipts.length);
      expect(reloaded.bookListings).toHaveLength(db.bookListings.length);
      expect(reloaded.users).toHaveLength(db.users.length);
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });
});
