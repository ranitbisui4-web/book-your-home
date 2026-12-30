import { NextResponse } from "next/server";
import { z } from "zod";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser } from "@/lib/auth/session";
import { generateId } from "@/lib/utils";

const schema = z.object({
  title: z.string().min(2).max(80).default("My Shortlisted Stays"),
  listingIds: z.array(z.string()).min(1).max(4)
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const body: unknown = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select 1 to 4 stays to share." }, { status: 400 });
  }
  const db = getDB();
  const token = generateId("parent").replace("parent_", "cn");
  const shortlist = {
    id: generateId("sl"),
    token,
    studentId: user?.id ?? "guest",
    studentName: user?.fullName ?? "CampusNest Student",
    title: parsed.data.title,
    listingIds: parsed.data.listingIds,
    createdAt: new Date().toISOString()
  };
  db.shortlists.unshift(shortlist);
  saveDB(db);
  return NextResponse.json({ shortlist, shareUrl: `/shortlist/${token}` }, { status: 201 });
}
