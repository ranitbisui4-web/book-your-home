import { NextResponse } from "next/server";
import { z } from "zod";
import { getDB, saveDB, appendAuditLog } from "@/lib/store/db";
import { getCurrentUser, hasRole } from "@/lib/auth/session";

const schema = z.object({
  roles: z.array(z.enum(["student", "owner", "delivery_partner", "verifier", "admin"])).min(1)
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!hasRole(user, "admin")) {
    return NextResponse.json({ error: "Admin role required." }, { status: 403 });
  }
  const { id } = await context.params;
  const body: unknown = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid roles" }, { status: 400 });

  const db = getDB();
  const target = db.users.find((u) => u.id === id);
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });
  target.roles = parsed.data.roles;
  appendAuditLog(db, {
    actorId: user!.id,
    actorName: user!.fullName,
    action: "USER_ROLES_UPDATED",
    entityType: "profile",
    entityId: target.id,
    metadata: { roles: target.roles }
  });
  saveDB(db);
  return NextResponse.json({ user: target });
}
