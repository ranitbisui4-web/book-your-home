import { NextResponse } from "next/server";
import { getDB, saveDB } from "@/lib/store/db";
import { getCurrentUser } from "@/lib/auth/session";
import { createWantedBookSchema } from "@/modules/books";
import { generateId } from "@/lib/utils";

export async function GET() {
  const db = getDB();
  return NextResponse.json({ wanted: db.wantedBooks });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

  const body: unknown = await req.json();
  const parsed = createWantedBookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid wanted book details" }, { status: 400 });
  }

  const db = getDB();
  const item = {
    id: generateId("wb"),
    studentId: user.id,
    studentName: user.fullName,
    title: parsed.data.title,
    course: parsed.data.course,
    semester: parsed.data.semester,
    subject: parsed.data.subject,
    maxBudget: parsed.data.maxBudget ?? 0,
    fulfilled: false,
    createdAt: new Date().toISOString()
  };
  db.wantedBooks.unshift(item);
  saveDB(db);
  return NextResponse.json({ wanted: item }, { status: 201 });
}
