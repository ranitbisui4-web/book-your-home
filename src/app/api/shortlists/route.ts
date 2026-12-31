import { NextResponse } from "next/server";
import { z } from "zod";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser, isUserBlocked } from "@/lib/auth/session";
import {
  createShortlistSupabase,
  isSupabaseStorageActive
} from "@/lib/store/supabase";
import { generateId } from "@/lib/utils";

const schema = z.object({
  title: z.string().min(2).max(80).default("My Shortlisted Stays"),
  listingIds: z.array(z.string().min(1)).min(1).max(4)
});

export async function POST(req: Request) {
  // Approved decision: require authentication for shortlist creation (no guest creation)
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to create a shareable shortlist." }, { status: 401 });
  }
  if (isUserBlocked(user)) {
    return NextResponse.json({ error: "Your account is currently suspended." }, { status: 403 });
  }

  const body: unknown = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select 1 to 4 stays to share." }, { status: 400 });
  }

  if (isSupabaseStorageActive()) {
    const result = await createShortlistSupabase({
      studentId: user.id,
      title: parsed.data.title,
      listingIds: parsed.data.listingIds
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
    }
    return NextResponse.json(result, { status: 201 });
  }

  const db = getDB();
  const token = generateId("parent").replace("parent_", "cn");
  const shortlist = {
    id: generateId("sl"),
    token,
    studentId: user.id,
    studentName: user.fullName,
    title: parsed.data.title,
    listingIds: parsed.data.listingIds,
    createdAt: new Date().toISOString()
  };
  db.shortlists.unshift(shortlist);
  saveDB(db);
  return NextResponse.json({ shortlist, shareUrl: `/shortlist/${token}` }, { status: 201 });
}
