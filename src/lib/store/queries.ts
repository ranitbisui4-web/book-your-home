import { getDB } from "./db";
import { calculateTrueMonthlyCost, evaluateVacancyStatus } from "@/modules/stays";
import { calculateMessStatement } from "@/modules/mess";
import type { StayListing, SponsorOffer, Area, College } from "./types";

export interface EnrichedStay extends StayListing {
  costBreakdown: ReturnType<typeof calculateTrueMonthlyCost>;
  safetyCheck: { verifierName: string; checkedAt: string; disclaimer: string; notes: string } | null;
  areaName: string;
  vacantBedsCount: number;
}

export function getPublicStaysData(): {
  stays: EnrichedStay[];
  areas: Area[];
  college: College;
  sponsors: SponsorOffer[];
} {
  const db = getDB();
  const stays: EnrichedStay[] = db.stays
    .map((s) => {
      const evaluated = evaluateVacancyStatus(s.status, s.lastVacancyConfirmedAt);
      const chk = db.safetyChecks.find((c) => c.listingId === s.id);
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
        safetyCheck: chk
          ? {
              verifierName: chk.verifierName,
              checkedAt: chk.checkedAt,
              disclaimer: chk.disclaimer,
              notes: chk.notes
            }
          : null,
        areaName: db.areas.find((a) => a.id === s.areaId)?.name ?? "",
        vacantBedsCount: s.beds.filter((b) => !b.isOccupied).length
      };
    })
    .filter((s) => s.status === "live" || s.status === "unconfirmed");

  return {
    stays,
    areas: db.areas,
    college: db.colleges[0]!,
    sponsors: db.sponsors.filter((sp) => sp.active)
  };
}

export function getStayDetailData(id: string) {
  const db = getDB();
  const stay = db.stays.find((s) => s.id === id);
  if (!stay) return null;

  const status = evaluateVacancyStatus(stay.status, stay.lastVacancyConfirmedAt);
  const costBreakdown = calculateTrueMonthlyCost({
    rentMonthly: stay.rentMonthly,
    electricityMonthly: stay.electricityMonthly,
    waterWifiMonthly: stay.waterWifiMonthly,
    mealEstimateMonthly: stay.mealEstimateMonthly,
    maintenanceMonthly: stay.maintenanceMonthly,
    commuteMonthly: stay.commuteMonthly,
    deposit: stay.deposit,
    brokerFee: stay.brokerFee
  });
  const safetyCheck = db.safetyChecks.find((c) => c.listingId === stay.id) ?? null;
  const reviews = db.reviews
    .filter((r) => r.targetType === "stay" && r.targetId === stay.id)
    .map((r) => ({ id: r.id, reviewerName: r.reviewerName, rating: r.rating, comment: r.comment }));
  const heldBedIds = db.stayRequests
    .filter((r) => r.listingId === stay.id && r.status === "held")
    .map((h) => h.bedId);

  return {
    stay: {
      ...stay,
      status,
      costBreakdown,
      safetyCheck
    },
    reviews,
    heldBedIds
  };
}

export function getDashboardSnapshot(userId: string | null) {
  const db = getDB();
  const group = db.messGroups[0]!;
  const monthKey = group.activeMonth;
  const expenses = db.marketExpenses.filter(
    (e) => e.messId === group.id && e.monthKey === monthKey
  );
  const totalSpending = expenses.reduce((sum, e) => sum + e.amount, 0);
  const members = group.memberIds.map((uid) => {
    const u = db.users.find((x) => x.id === uid);
    const marks = db.mealMarks.filter(
      (m) => m.messId === group.id && m.memberId === uid && m.mealDate.startsWith(monthKey)
    );
    const meals = marks.reduce((sum, m) => sum + m.breakfast + m.lunch + m.dinner, 0);
    const alreadySpent = expenses
      .filter((e) => e.paidByUserId === uid)
      .reduce((sum, e) => sum + e.amount, 0);
    return { memberId: uid, userId: uid, name: u?.fullName ?? "Member", meals, alreadySpent };
  });
  const messStatement = calculateMessStatement({
    messId: group.id,
    monthKey,
    fixedCostMonthly: group.fixedCostMonthly,
    locked: db.monthCloses.some((mc) => mc.messId === group.id && mc.monthKey === monthKey && mc.locked),
    members,
    totalSpending
  });

  const activeUserId = userId ?? "usr_student_1";
  const myReceipts = db.rentReceipts.filter((r) => r.studentId === activeUserId);
  const pendingReceipts = myReceipts.filter((r) => !r.ownerConfirmed);
  const myVegOrders = db.vegOrders.filter(
    (o) => o.studentId === activeUserId && o.status !== "cancelled"
  );
  const myBookReservations = db.bookListings.filter(
    (b) => b.reservedById === activeUserId || b.sellerId === activeUserId
  );
  const myComplaints = db.complaints.filter((c) => c.studentId === activeUserId);
  const currentStay = db.stays[0] ?? null;

  return {
    isAuthenticated: Boolean(userId),
    currentStay: currentStay
      ? {
          id: currentStay.id,
          title: currentStay.title,
          address: currentStay.address,
          trustLevel: currentStay.trustLevel,
          rentMonthly: currentStay.rentMonthly
        }
      : null,
    nextRentDueDate: "5th of next month",
    pendingReceiptsCount: pendingReceipts.length,
    latestReceipt: myReceipts[0] ?? null,
    mess: {
      name: group.name,
      monthKey,
      mealRate: messStatement.mealRate,
      totalSpending: messStatement.totalSpending,
      myDues: messStatement.members.find((m) => m.userId === activeUserId)?.dues ?? messStatement.members[0]?.dues ?? 0,
      myMeals: messStatement.members.find((m) => m.userId === activeUserId)?.meals ?? 0
    },
    vegOrders: myVegOrders.slice(0, 3).map((o) => ({
      id: o.id,
      runDate: o.runDate,
      status: o.status,
      total: o.total,
      deliveryCode: o.deliveryCode
    })),
    bookEnquiries: myBookReservations.slice(0, 4).map((b) => ({
      id: b.id,
      title: b.title,
      status: b.status,
      askingPrice: b.askingPrice,
      isFree: b.isFree,
      reservedByName: b.reservedByName
    })),
    notifications: db.auditLogs.slice(0, 5).map((a) => ({
      id: a.id,
      action: a.action,
      actorName: a.actorName,
      createdAt: a.createdAt
    })),
    openComplaintsCount: myComplaints.filter((c) => c.status !== "resolved").length,
    wantedBooksCount: db.wantedBooks.filter((w) => !w.fulfilled).length
  };
}
