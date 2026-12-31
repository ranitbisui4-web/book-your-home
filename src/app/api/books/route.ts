import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, isUserBlocked } from "@/lib/auth/session";
import {
  BOOK_EXPIRY_DAYS,
  createBookListingSchema,
  MAX_ACTIVE_BOOK_LISTINGS_PER_STUDENT
} from "@/modules/books";
import { generateId } from "@/lib/utils";
import { checkRateLimitAsync, getRequestClientKey, rateLimitResponse } from "@/lib/security/rate-limit";
import { isSupabaseStorageActive, listBooksSupabase } from "@/lib/store/supabase";

export async function GET(req: Request) {
  const db = getDB();
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const course = url.searchParams.get("course") ?? "";
  const semester = url.searchParams.get("semester") ? Number(url.searchParams.get("semester")) : null;
  const status = url.searchParams.get("status") ?? "";

  if (isSupabaseStorageActive() && !q && !course && !semester && !status) {
    const sbData = await listBooksSupabase();
    if (sbData) {
      return NextResponse.json({ ...sbData, courses: [] });
    }
  }

  let books = db.bookListings.filter((b) => b.status !== "removed");
  if (q) {
    books = books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.subject.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q)
    );
  }
  if (course) books = books.filter((b) => b.course === course);
  if (semester) books = books.filter((b) => b.semester === semester);
  if (status) books = books.filter((b) => b.status === status);

  const courses = Array.from(new Set(db.bookListings.map((b) => b.course)));
  return NextResponse.json({ books, wanted: db.wantedBooks, courses });
}

export async function POST(req: Request) {
  const rl = await checkRateLimitAsync(getRequestClientKey(req, "books_create"), 20, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl);

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to list a book." }, { status: 401 });
  if (isUserBlocked(user)) {
    return NextResponse.json({ error: "Your account is currently blocked." }, { status: 403 });
  }

  const body: unknown = await req.json();
  const parsed = createBookListingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid book listing" },
      { status: 400 }
    );
  }

  const db = getDB();
  const activeListings = db.bookListings.filter(
    (b) => b.sellerId === user.id && (b.status === "for_sale" || b.status === "free" || b.status === "reserved")
  );
  const activeCount = activeListings.length;

  // Audit check: duplicate listing detection (same seller + ISBN or normalized title)
  const normTitle = parsed.data.title.trim().toLowerCase();
  const normIsbn = (parsed.data.isbn ?? "").replace(/[^0-9X]/gi, "");
  const duplicateBook = activeListings.find(
    (b) =>
      (normIsbn && b.isbn.replace(/[^0-9X]/gi, "") === normIsbn) ||
      b.title.trim().toLowerCase() === normTitle
  );
  if (duplicateBook) {
    return NextResponse.json(
      { error: `Duplicate listing detected: you already have an active listing for "${duplicateBook.title}".` },
      { status: 409 }
    );
  }

  if (activeCount >= MAX_ACTIVE_BOOK_LISTINGS_PER_STUDENT) {
    return NextResponse.json(
      { error: `Maximum ${MAX_ACTIVE_BOOK_LISTINGS_PER_STUDENT} active book listings allowed per student.` },
      { status: 403 }
    );
  }

  const askingPrice = parsed.data.isFree ? 0 : parsed.data.askingPrice;
  const book = {
    id: generateId("bk"),
    isbn: parsed.data.isbn ?? "",
    title: parsed.data.title,
    author: parsed.data.author,
    edition: parsed.data.edition ?? "",
    mrp: parsed.data.mrp,
    course: parsed.data.course,
    semester: parsed.data.semester,
    subject: parsed.data.subject,
    sellerId: user.id,
    sellerName: user.fullName,
    sellerRating: 4.8,
    condition: parsed.data.condition,
    askingPrice,
    isFree: parsed.data.isFree,
    isBundle: parsed.data.isBundle,
    bundleNote: parsed.data.bundleNote ?? "",
    isOriginalConfirmed: true,
    pickupSpot: parsed.data.pickupSpot,
    status: parsed.data.isFree ? ("free" as const) : ("for_sale" as const),
    reservedById: null,
    reservedByName: null,
    reservationExpiresAt: null,
    expiresAt: new Date(Date.now() + BOOK_EXPIRY_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString()
  };

  db.bookListings.unshift(book);

  // Match wanted books and queue alert in outbox (Section 5.4)
  const matchingWanted = db.wantedBooks.filter(
    (w) =>
      !w.fulfilled &&
      (w.title.toLowerCase().includes(book.title.toLowerCase().slice(0, 8)) ||
        (w.course === book.course && w.semester === book.semester))
  );
  for (const w of matchingWanted) {
    db.outbox.unshift({
      id: generateId("out"),
      channel: "email",
      recipientId: w.studentId,
      eventType: "wanted_book_match",
      payload: { bookTitle: book.title, askingPrice: book.askingPrice, bookId: book.id },
      sentAt: null,
      createdAt: new Date().toISOString()
    });
  }

  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: "BOOK_LISTED",
    entityType: "book_listing",
    entityId: book.id,
    metadata: { mrp: book.mrp, askingPrice: book.askingPrice, matchedWanted: matchingWanted.length }
  });
  saveDB(db);

  return NextResponse.json({ book, matchedWantedCount: matchingWanted.length }, { status: 201 });
}
