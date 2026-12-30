import { NextResponse } from "next/server";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser } from "@/lib/auth/session";
import { createReviewSchema } from "@/modules/reports";
import { generateId } from "@/lib/utils";

// Section 6: Reviews allowed only after a confirmed stay, order, or book sale
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to review." }, { status: 401 });

  const body: unknown = await req.json();
  const parsed = createReviewSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid review" }, { status: 400 });

  const db = getDB();
  let confirmed = false;
  if (parsed.data.targetType === "stay") {
    confirmed =
      db.stayRequests.some(
        (r) => r.studentId === user.id && r.listingId === parsed.data.targetId && r.status === "moved_in"
      ) ||
      db.rentReceipts.some(
        (rc) => rc.studentId === user.id && rc.propertyId === parsed.data.targetId && rc.ownerConfirmed
      );
  } else if (parsed.data.targetType === "veg_order") {
    confirmed = db.vegOrders.some(
      (o) => o.studentId === user.id && o.id === parsed.data.targetId && o.status === "delivered"
    );
  } else if (parsed.data.targetType === "book_sale") {
    confirmed = db.bookListings.some(
      (b) => b.id === parsed.data.targetId && b.reservedById === user.id && b.status === "sold"
    );
  }

  if (!confirmed) {
    return NextResponse.json(
      { error: "Reviews are only allowed after a confirmed stay, delivered order, or completed book sale." },
      { status: 403 }
    );
  }

  const review = {
    id: generateId("rev"),
    reviewerId: user.id,
    reviewerName: user.fullName,
    targetType: parsed.data.targetType,
    targetId: parsed.data.targetId,
    rating: parsed.data.rating,
    comment: parsed.data.comment ?? "",
    createdAt: new Date().toISOString()
  };
  db.reviews.unshift(review);
  saveDB(db);
  return NextResponse.json({ review }, { status: 201 });
}
