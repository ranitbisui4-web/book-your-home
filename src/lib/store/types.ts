import type { TrustLevel, StayListingStatus, StayRequestStatus } from "@/modules/stays";
import type { VegOrderStatus } from "@/modules/veg";
import type { BookCondition, BookListingStatus } from "@/modules/books";
import type { StrikeAction } from "@/modules/reports";

export type AppRole = "student" | "owner" | "delivery_partner" | "verifier" | "admin";

export interface College {
  id: string;
  name: string;
  nameBn: string;
  city: string;
  lat: number;
  lng: number;
}

export interface Area {
  id: string;
  collegeId: string;
  name: string;
  nameBn: string;
  avgCommuteCostMonthly: number;
  lat: number;
  lng: number;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  language: "en" | "bn";
  isAdultConfirmed: boolean;
  collegeId: string;
  course: string;
  semester: number;
  roles: AppRole[];
  emailAlerts: boolean;
  pushAlerts: boolean;
  consentGivenAt: string;
  strikeCount: number;
  blockedUntil: string | null;
  banned: boolean;
  createdAt: string;
}

export interface Bed {
  id: string;
  label: string;
  isOccupied: boolean;
}

export interface StayListing {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  collegeId: string;
  areaId: string;
  title: string;
  titleBn: string;
  propertyType: "mess" | "pg" | "hostel" | "flat";
  genderAllowed: "boys" | "girls" | "any";
  address: string;
  lat: number;
  lng: number;
  distanceKm: number;
  isBroker: boolean;
  brokerFee: number;
  roomLabel: string;
  capacity: number;
  hasAttachedBath: boolean;
  hasAc: boolean;
  beds: Bed[];
  rentMonthly: number;
  electricityMonthly: number;
  waterWifiMonthly: number;
  mealEstimateMonthly: number;
  maintenanceMonthly: number;
  commuteMonthly: number;
  deposit: number;
  noticeDays: number;
  rules: string[];
  amenities: string[];
  photos: string[];
  status: StayListingStatus;
  trustLevel: TrustLevel;
  trustExpiresAt: string | null;
  lastVacancyConfirmedAt: string | null;
  oddPriceFlag: boolean;
  duplicatePhotoFlag: boolean;
  createdAt: string;
}

export interface SafetyCheck {
  id: string;
  listingId: string;
  verifierId: string;
  verifierName: string;
  exitClear: boolean;
  electricalSafeVisual: boolean;
  lightingAdequate: boolean;
  waterCleanVisual: boolean;
  lockableDoors: boolean;
  phoneVerified: boolean;
  ownerIdChecked: boolean;
  siteVisited: boolean;
  notes: string;
  disclaimer: string;
  checkedAt: string;
}

export interface StayRequest {
  id: string;
  listingId: string;
  bedId: string;
  studentId: string;
  studentName: string;
  message: string;
  status: StayRequestStatus;
  holdExpiresAt: string | null;
  createdAt: string;
}

export interface Shortlist {
  id: string;
  token: string;
  studentId: string;
  studentName: string;
  title: string;
  listingIds: string[];
  createdAt: string;
}

export interface ConditionReport {
  id: string;
  studentId: string;
  propertyId: string;
  propertyTitle: string;
  phase: "move_in" | "move_out";
  depositAmount: number;
  noticeDays: number;
  termsSummary: string;
  photos: string[];
  createdAt: string;
}

export interface RentReceipt {
  id: string;
  studentId: string;
  studentName: string;
  ownerId: string;
  propertyId: string;
  propertyTitle: string;
  monthLabel: string;
  amount: number;
  paymentMethod: "upi" | "cash";
  upiReference: string;
  ownerConfirmed: boolean;
  ownerConfirmedAt: string | null;
  createdAt: string;
}

export interface Complaint {
  id: string;
  studentId: string;
  studentName: string;
  propertyId: string;
  propertyTitle: string;
  title: string;
  description: string;
  photos: string[];
  status: "open" | "acknowledged" | "in_progress" | "resolved";
  ownerResponse: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessGroup {
  id: string;
  propertyId: string;
  name: string;
  fixedCostMonthly: number;
  activeMonth: string;
  managerId: string;
  memberIds: string[];
}

export interface MealMark {
  id: string;
  messId: string;
  memberId: string;
  mealDate: string; // YYYY-MM-DD
  breakfast: number;
  lunch: number;
  dinner: number;
  updatedBy: string;
  updatedAt: string;
}

export interface MarketExpense {
  id: string;
  messId: string;
  monthKey: string; // YYYY-MM
  paidByUserId: string;
  paidByName: string;
  amount: number;
  description: string;
  billPhotoUrl: string;
  source: "manual" | "veg_order";
  vegOrderId?: string;
  expenseDate: string;
  createdAt: string;
}

export interface MonthClose {
  id: string;
  messId: string;
  monthKey: string;
  totalSpending: number;
  totalMeals: number;
  mealRate: number;
  fixedCostPerMember: number;
  closedBy: string;
  closedAt: string;
  locked: boolean;
}

export interface VegItem {
  id: string;
  name: string;
  nameBn: string;
  unit: string;
  category: string;
  pricePerUnit: number;
  available: boolean;
}

export interface VegOrderItem {
  vegItemId: string;
  name: string;
  nameBn: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  marketActualPrice?: number;
  priceAlertApproved?: boolean;
  lineTotal: number;
}

export interface VegOrder {
  id: string;
  studentId: string;
  studentName: string;
  messId?: string;
  runDate: string;
  status: VegOrderStatus;
  items: VegOrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: "cash" | "upi";
  paid: boolean;
  deliveryCode: string;
  outOfStockPref: "replace" | "skip";
  isStandingWeekly: boolean;
  gateNote: string;
  problemNote?: string;
  problemPhotoUrl?: string;
  problemReportedAt?: string;
  deliveredAt?: string;
  createdAt: string;
}

export interface BookListing {
  id: string;
  isbn: string;
  title: string;
  author: string;
  edition: string;
  mrp: number;
  course: string;
  semester: number;
  subject: string;
  sellerId: string;
  sellerName: string;
  sellerRating: number;
  condition: BookCondition;
  askingPrice: number;
  isFree: boolean;
  isBundle: boolean;
  bundleNote: string;
  isOriginalConfirmed: boolean;
  pickupSpot: string;
  status: BookListingStatus;
  reservedById: string | null;
  reservedByName: string | null;
  reservationExpiresAt: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface WantedBook {
  id: string;
  studentId: string;
  studentName: string;
  title: string;
  course: string;
  semester: number;
  subject: string;
  maxBudget: number;
  fulfilled: boolean;
  createdAt: string;
}

export interface Review {
  id: string;
  reviewerId: string;
  reviewerName: string;
  targetType: "stay" | "veg_order" | "book_sale";
  targetId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface SponsorOffer {
  id: string;
  title: string;
  description: string;
  category: "stationery" | "tiffin" | "cycle" | "library" | "coaching";
  ctaUrl: string;
  label: "Sponsored";
  active: boolean;
  createdAt: string;
}

export interface Report {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: "listing" | "user" | "veg_order" | "book_listing";
  targetId: string;
  targetLabel: string;
  reason: string;
  details: string;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  resolutionNote: string;
  strikeIssued: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Strike {
  id: string;
  userId: string;
  userName: string;
  reportId: string;
  strikeNumber: number;
  action: StrikeAction;
  reason: string;
  issuedBy: string;
  issuedAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface OutboxEntry {
  id: string;
  channel: "email" | "push" | "partner_dispatch";
  recipientId?: string;
  eventType: string;
  payload: Record<string, unknown>;
  sentAt: string | null;
  createdAt: string;
}

export interface SearchDemandEvent {
  areaId: string;
  maxRent: number;
  propertyType: string;
  createdAt: string;
}

export interface CampusNestDB {
  colleges: College[];
  areas: Area[];
  users: UserProfile[];
  stays: StayListing[];
  safetyChecks: SafetyCheck[];
  stayRequests: StayRequest[];
  shortlists: Shortlist[];
  conditionReports: ConditionReport[];
  rentReceipts: RentReceipt[];
  complaints: Complaint[];
  messGroups: MessGroup[];
  mealMarks: MealMark[];
  marketExpenses: MarketExpense[];
  monthCloses: MonthClose[];
  vegItems: VegItem[];
  vegPriceDate: string;
  vegOrders: VegOrder[];
  bookListings: BookListing[];
  wantedBooks: WantedBook[];
  reviews: Review[];
  sponsors: SponsorOffer[];
  reports: Report[];
  strikes: Strike[];
  auditLogs: AuditLog[];
  outbox: OutboxEntry[];
  searchDemand: SearchDemandEvent[];
}
