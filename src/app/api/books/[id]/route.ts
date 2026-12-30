import { NextResponse } from "next/server";
import { z } from "zod";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import { BOOK_EXPIRY_DAYS } from "@/modules/books";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDB();
  const book = db.bookListings.find((b) => b.id === id);
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });
  const reviews = db.reviews.filter((r) => r.targetType === "book_sale" && r.targetId === id);
  return NextResponse.json({ book, reviews });
}

const patchSchema = z.object({
  action: z.enum(["mark_sold", "release", "renew"])
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const db = getDB();
  const book = db.bookListings.find((b) => b.id === id);
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });

  if (book.sellerId !== user.id && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Only the seller can update this book." }, { status: 403 });
  }
  const body: unknown = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid action" }, { status: 400 });

  if (parsed.data.action === "mark_sold") {
    book.status = "sold";
  } else if (parsed.data.action === "release") {
    book.status = book.isFree ? "free" : "for_sale";
    book.reservedById = null;
    book.reservedByName = null;
    book.reservationExpiresAt = null;
  } else if (parsed.data.action === "renew") {
    book.expiresAt = new Date(Date.now() + BOOK_EXPIRY_DAYS * 24 * 60 * 60 * 1000).toISOString();
    if (book.status === "expired") book.status = book.isFree ? "free" : "for_sale";
  }

  saveDB(db);
  return NextResponse.json({ book });
}
