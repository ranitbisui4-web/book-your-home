import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, isUserBlocked } from "@/lib/auth/session";
import {
  isSupabaseStorageActive,
  reserveBookAtomicSupabase
} from "@/lib/store/supabase";
import { BOOK_RESERVATION_HOURS } from "@/modules/books";

// TC-10: Second student requests a reserved book -> Shown as reserved / rejected cleanly
export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to reserve a book." }, { status: 401 });
  if (isUserBlocked(user)) {
    return NextResponse.json({ error: "Your account is currently blocked." }, { status: 403 });
  }

  const { id } = await context.params;

  if (isSupabaseStorageActive()) {
    const result = await reserveBookAtomicSupabase({
      listingIdOrLegacy: id,
      buyerId: user.id,
      holdHours: BOOK_RESERVATION_HOURS
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 409 });
    }
    return NextResponse.json(result);
  }

  const db = getDB();
  const book = db.bookListings.find((b) => b.id === id);
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });

  if (book.sellerId === user.id) {
    return NextResponse.json({ error: "You cannot reserve your own book." }, { status: 400 });
  }
  if (book.status === "sold") {
    return NextResponse.json({ error: "This book has already been sold." }, { status: 409 });
  }
  if (book.status === "reserved") {
    return NextResponse.json(
      { error: "This book is already reserved by another student (48-hour hold)." },
      { status: 409 }
    );
  }

  book.status = "reserved";
  book.reservedById = user.id;
  book.reservedByName = user.fullName;
  book.reservationExpiresAt = new Date(
    Date.now() + BOOK_RESERVATION_HOURS * 60 * 60 * 1000
  ).toISOString();

  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: "BOOK_RESERVED",
    entityType: "book_listing",
    entityId: book.id,
    metadata: { pickupSpot: book.pickupSpot }
  });
  saveDB(db);
  return NextResponse.json({ book });
}
