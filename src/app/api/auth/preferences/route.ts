import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";

const prefsSchema = z.object({
  language: z.enum(["en", "bn"]).optional(),
  emailAlerts: z.boolean().optional(),
  pushAlerts: z.boolean().optional(),
  course: z.string().max(60).optional(),
  semester: z.number().int().min(1).max(10).optional()
});

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body: unknown = await req.json();
  const parsed = prefsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid preferences" }, { status: 400 });
  }
  const db = getDB();
  const target = db.users.find((u) => u.id === user.id);
  if (!target) return NextResponse.json({ error: "Not found" }, { status: 404 });
  Object.assign(target, parsed.data);
  appendAuditLog(db, {
    actorId: user.id,
    actorName: user.fullName,
    action: "PREFERENCES_UPDATED",
    entityType: "profile",
    entityId: user.id,
    metadata: parsed.data
  });
  saveDB(db);
  return NextResponse.json({ user: target });
}
