import { NextResponse } from "next/server";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";
import { createSponsorSchema } from "@/modules/reports";
import { generateId } from "@/lib/utils";

export async function GET() {
  const db = getDB();
  return NextResponse.json({ sponsors: db.sponsors });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!hasRole(user, "admin")) {
    return NextResponse.json({ error: "Admin role required." }, { status: 403 });
  }
  const body: unknown = await req.json();
  const parsed = createSponsorSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid sponsor offer" }, { status: 400 });

  const db = getDB();
  const sponsor = {
    id: generateId("sp"),
    ...parsed.data,
    label: "Sponsored" as const,
    active: true,
    createdAt: new Date().toISOString()
  };
  db.sponsors.unshift(sponsor);
  appendAuditLog(db, {
    actorId: user!.id,
    actorName: user!.fullName,
    action: "SPONSOR_OFFER_ADDED",
    entityType: "sponsor",
    entityId: sponsor.id,
    metadata: { title: sponsor.title, category: sponsor.category }
  });
  saveDB(db);
  return NextResponse.json({ sponsor }, { status: 201 });
}
