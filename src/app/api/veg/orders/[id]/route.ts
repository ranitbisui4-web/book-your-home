import { NextResponse } from "next/server";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import {
  canReportVegProblem,
  isBeforeVegCutoff,
  reportVegProblemSchema
} from "@/modules/veg";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = getDB();
  const order = db.vegOrders.find((o) => o.id === id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  if (order.studentId !== user.id && !hasRole(user, "admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!isBeforeVegCutoff() || order.status !== "placed") {
    return NextResponse.json(
      { error: "Orders can be changed or cancelled only before 9 pm IST." },
      { status: 400 }
    );
  }
  order.status = "cancelled";
  saveDB(db);
  return NextResponse.json({ order });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  // Report bad or short-weight items with photo within 2 hours of delivery
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = getDB();
  const order = db.vegOrders.find((o) => o.id === id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.studentId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  if (order.status !== "delivered" || !canReportVegProblem(order.deliveredAt ?? null)) {
    return NextResponse.json(
      { error: "Quality or short-weight issues must be reported within 2 hours of delivery." },
      { status: 400 }
    );
  }

  const body: unknown = await req.json();
  const parsed = reportVegProblemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a short description of the problem." }, { status: 400 });
  }

  order.status = "problem";
  order.problemNote = parsed.data.note;
  order.problemPhotoUrl = parsed.data.photoUrl ?? "";
  order.problemReportedAt = new Date().toISOString();
  saveDB(db);
  return NextResponse.json({ order });
}
